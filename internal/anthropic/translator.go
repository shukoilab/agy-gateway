package anthropic

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"

	"agy-gateway/internal/acp"
	"agy-gateway/internal/media"
)

// Translator converts Anthropic MessageRequest structures into ACP prompt payloads.
//
// @purpose Maps Anthropic system prompts and multi-turn conversational history into standardized ACP PromptBlocks.
// @rationale Eliminates prompt-injected tool XML envelopes and synthetic system directives. Tools are passed natively
// to ACP session/new via LoopbackServer mcpServers.
// @preconditions req must be non-nil.
// @invariants Thread-safe, pure deterministic transformation.
type Translator struct {
	// maxHistoryTokens is the configured budget; > 0 always wins, 0 derives from the model window.
	maxHistoryTokens int
	// historyFraction is the share of the window used when deriving. Zero means the default.
	historyFraction float64
	// budget is the budget resolved for one request, or 0 to derive it.
	//
	// @purpose Keeps the shared Translator immutable while sizing each request against its own model.
	// @rationale One Translator serves every model, but a Claude window is 200K and a Gemini window is
	// 1M; a single constant cannot bound both honestly. BoundFor returns a shallow copy so concurrent
	// requests never observe each other's budget.
	// @invariants Written only by BoundFor on a fresh copy.
	budget int
	// media resolves consumer-supplied image references. nil keeps the translator text-only.
	media *media.Resolver
}

// NewTranslator creates an initialized Translator with history bounding disabled.
func NewTranslator() *Translator {
	return &Translator{}
}

// NewTranslatorWithBudget creates a Translator that bounds rendered history to maxHistoryTokens.
//
// @purpose Prevents pathological client histories from collapsing the agent into tool-call loops.
// @param maxHistoryTokens estimated-token budget; <= 0 disables the bound.
// @returns a Translator ready for concurrent use.
func NewTranslatorWithBudget(maxHistoryTokens int) *Translator {
	return &Translator{maxHistoryTokens: maxHistoryTokens}
}

// NewTranslatorWithWindowFraction creates a Translator that derives its budget from the model window.
//
// @purpose Supplies the derivation inputs once, per process.
// @rationale An explicit maxHistoryTokens still wins inside BoundFor; this only adds the
// window-based fallback so the per-request path stays allocation-only.
// @preconditions fraction may be out of range; HistoryBudget substitutes the default.
// @param maxHistoryTokens configured budget; > 0 overrides derivation, 0 derives.
// @param fraction share of the model window to use when deriving.
// @returns A Translator ready for concurrent use.
// @invariants O(1).
func NewTranslatorWithWindowFraction(maxHistoryTokens int, fraction float64) *Translator {
	return &Translator{maxHistoryTokens: maxHistoryTokens, historyFraction: fraction}
}

// BoundFor returns a shallow copy of the translator whose budget is resolved for one model window.
//
// @purpose Sizes the rendered history against the model that will read it.
// @rationale Same reasoning as the OpenAI translator: a fixed budget cannot be correct for both a 1M
// and a 200K window, and mutating shared state would race across requests.
// @preconditions t is not nil.
// @param window the resolved model's context window in tokens; <= 0 means unknown.
// @returns A translator identical to t except for its resolved budget.
// @invariants O(1); never mutates t.
func (t *Translator) BoundFor(window int) *Translator {
	derived := acp.HistoryBudget(window, t.maxHistoryTokens, t.historyFraction)
	if derived == t.maxHistoryTokens {
		return t
	}
	cp := *t
	cp.budget = derived
	return &cp
}

// historyBudget is the effective budget for this render.
//
// @purpose Collapses the derived and explicit paths so the render consults one number.
// @rationale 0 must keep meaning "unbounded" for a caller that never resolved a window.
// @preconditions None.
// @returns the token budget, where 0 disables bounding.
// @invariants O(1); pure.
// HistoryBudgetTokens exposes the budget resolved for this request.
//
// @purpose Lets the handler log which window the history was sized against.
// @rationale A compaction complaint is otherwise indistinguishable from a wrong model window; the
// resolved number is the one fact that separates them.
// @preconditions t may be a BoundFor copy.
// @returns the resolved token budget, or 0 when the bound is disabled.
// @throws None.
// @invariants O(1); never mutates.
func (t *Translator) HistoryBudgetTokens() int { return t.historyBudget() }

func (t *Translator) historyBudget() int {
	if t.budget > 0 {
		return t.budget
	}
	return t.maxHistoryTokens
}

// WithMedia attaches an image resolver, enabling Anthropic image blocks to become ACP image blocks.
//
// @purpose Enables the multimodal path without changing the text-only constructors.
// @rationale The fetch policy belongs to the server layer, so the resolver is injected.
// @preconditions r may be nil, which restores text-only behaviour.
// @param r Resolver built from configuration.
// @returns The same Translator, for chaining.
// @throws None.
// @invariants O(1).
func (t *Translator) WithMedia(r *media.Resolver) *Translator {
	t.media = r
	return t
}

// TranslateWithMedia renders the conversation and appends images from the newest user turn.
//
// @purpose Carries Anthropic `image` blocks through to the agent instead of replacing them with text.
// @rationale The previous implementation emitted the literal "[Image Attached]", so the model was
// asked about an image it never received. `agy` accepts image blocks natively.
// @preconditions t.media may be nil, in which case images fall back to the placeholder.
// @param ctx Cancellation root for remote fetches.
// @param req Decoded request.
// @param delimiter Legacy text-tool delimiter tag.
// @returns System prompt, ordered blocks, and the first image resolution error.
// @throws None; image failures are returned for the handler to map to a provider error.
// @invariants O(rendered history + images).
func (t *Translator) TranslateWithMedia(ctx context.Context, req *MessageRequest, delimiter string) (string, []acp.PromptBlock, error) {
	systemPrompt, blocks := t.Translate(req, delimiter)
	if t.media == nil || req == nil || len(req.Messages) == 0 {
		return systemPrompt, blocks, nil
	}
	last := req.Messages[len(req.Messages)-1]
	if !strings.EqualFold(last.Role, "user") {
		return systemPrompt, blocks, nil
	}
	images, err := t.imageBlocks(ctx, last)
	if err != nil {
		return "", nil, err
	}
	return systemPrompt, append(blocks, images...), nil
}

// imageBlocks resolves the image blocks of one message into ACP image blocks.
//
// @purpose Single resolution path for Anthropic image content.
// @rationale Both base64 and URL sources must be handled, and both must pass the same policy.
// @preconditions msg may carry no images.
// @param ctx Cancellation root for remote fetches.
// @param msg The user message.
// @returns Ordered image blocks.
// @throws The first resolution error.
// @invariants O(blocks); one fetch per image.
func (t *Translator) imageBlocks(ctx context.Context, msg Message) ([]acp.PromptBlock, error) {
	var blocks []acp.PromptBlock
	for _, block := range msg.Content.Blocks {
		if block.Type != "image" || block.Source == nil {
			continue
		}
		src := block.Source
		switch strings.ToLower(src.Type) {
		case "base64":
			ref := "data:" + src.MediaType + ";base64," + src.Data
			mimeType, data, err := t.media.Resolve(ctx, ref)
			if err != nil {
				return nil, err
			}
			blocks = append(blocks, acp.NewImageBlock(mimeType, data, ""))
		case "url":
			if src.URL == "" {
				continue
			}
			mimeType, data, err := t.media.Resolve(ctx, src.URL)
			if err != nil {
				return nil, err
			}
			blocks = append(blocks, acp.NewImageBlock(mimeType, data, src.URL))
		}
	}
	return blocks, nil
}

// Translate converts the Anthropic conversation into an ACP prompt payload.
// System instructions are returned separately and forwarded by the server layer as the first prompt
// block; neither the spec-level `systemPrompt` field (accepted and discarded by the agent) nor the
// vendor `_meta` dialect (policy-guarded, can answer a synthetic 429) is used.
func (t *Translator) Translate(req *MessageRequest, _ string) (string, []acp.PromptBlock) {
	systemPrompt := strings.TrimSpace(req.System.String())

	// Fast path: single message from user
	if len(req.Messages) == 1 && strings.ToLower(req.Messages[0].Role) == "user" {
		msg := req.Messages[0]
		if len(msg.Content.Blocks) == 0 && msg.Content.Text != "" {
			return systemPrompt, []acp.PromptBlock{
				{
					Type: "text",
					Text: strings.TrimSpace(msg.Content.Text),
				},
			}
		}
	}

	// Identify the newest tool results: they are what the agent needs to continue, so they are
	// never compacted even when older, oversized results exhaust the budget.
	intactToolIDs := newestToolResultIDs(req.Messages)

	// render produces the whole history with a given per-result cap, so the sizing pass and the real
	// pass share one code path.
	render := func(toolCap, intactCap int) string {
		var historyBuilder strings.Builder
		for _, msg := range req.Messages {
			switch strings.ToLower(msg.Role) {
			case "user":
				t.formatUserMessage(&historyBuilder, msg, intactToolIDs, toolCap, intactCap)
			case "assistant":
				t.formatAssistantMessage(&historyBuilder, msg)
			}
		}
		return strings.TrimSpace(historyBuilder.String())
	}

	// Size the per-result cap so the whole conversation fits the budget WITHOUT dropping turns, using
	// the same rule as the OpenAI translator: dropping turns is what made long agentic sessions forget
	// their own analysis and re-read the same files forever.
	budget := t.historyBudget()
	toolCap, intactCap := 0, 0
	if budget > 0 {
		uncompacted := render(0, 0)
		sizes, bodies := compactableBodyChars(req.Messages, intactToolIDs)
		intactSizes := intactBodyChars(req.Messages, intactToolIDs)
		caps := acp.PlanToolResultCaps(len(uncompacted)-bodies-intactTotal(intactSizes), intactSizes, sizes, budget)
		toolCap, intactCap = caps.CompactCap, caps.IntactCap
	}

	finalPrompt := render(toolCap, intactCap)
	if finalPrompt == "" {
		finalPrompt = "Hello"
	}
	finalPrompt = acp.BoundPrompt(finalPrompt, budget)

	return systemPrompt, []acp.PromptBlock{
		{
			Type: "text",
			Text: finalPrompt,
		},
	}
}

// compactableBodyChars measures the tool-result text the cap has to share.
//
// @purpose Supplies FitToolResultChars with the real per-result sizes.
// @rationale Rendering the history once with no cap and subtracting these body lengths is the exact
// overhead that remains, without duplicating the renderer's wrapper accounting. The sizes are returned
// individually because a flat cap derived from their average truncates results the budget could hold
// intact — measured on a real session, that discarded 42 results that fit.
// @param msgs the conversation messages in request order.
// @param intact tool_use ids whose results stay verbatim.
// @returns the per-result character lengths of compactable bodies, plus their total.
// @invariants O(len(msgs)); pure.
func compactableBodyChars(msgs []Message, intact map[string]struct{}) ([]int, int) {
	var sizes []int
	total := 0
	add := func(n int) {
		sizes = append(sizes, n)
		total += n
	}
	for _, msg := range msgs {
		if strings.ToLower(msg.Role) != "user" {
			continue
		}
		if len(msg.Content.Blocks) == 0 {
			// Text-only tool results carry no id, so they cannot be matched against `intact`;
			// treat them as compactable, exactly as the renderer does.
			trimmed := strings.TrimSpace(msg.Content.Text)
			if strings.HasPrefix(trimmed, "User: [Tool Execution Results]") || strings.HasPrefix(trimmed, "[Tool Execution Results]") {
				add(len(cleanAnthropicToolContent(trimmed, "")))
			}
			continue
		}
		for _, block := range msg.Content.Blocks {
			if block.Type != "tool_result" {
				continue
			}
			if _, keep := intact[block.ToolUseID]; keep {
				continue
			}
			resStr := ""
			switch c := block.Content.(type) {
			case string:
				resStr = c
			default:
				raw, _ := json.Marshal(c)
				resStr = string(raw)
			}
			add(len(cleanAnthropicToolContent(resStr, block.ToolUseID)))
		}
	}
	return sizes, total
}

// intactBodyChars measures the verbatim tool-result bodies the planner must reserve room for.
//
// @purpose Lets PlanToolResultCaps give the verbatim group its own bounded share.
// @rationale Charging these bodies fully against the overhead is what let one pathological newest result
// drive the allowance negative and drop every turn.
// @param msgs the conversation messages in request order.
// @param intact tool_use ids whose results stay verbatim.
// @returns the character length of each verbatim result body.
// @invariants O(len(msgs)); pure.
func intactBodyChars(msgs []Message, intact map[string]struct{}) []int {
	var sizes []int
	for _, msg := range msgs {
		if strings.ToLower(msg.Role) != "user" {
			continue
		}
		for _, block := range msg.Content.Blocks {
			if block.Type != "tool_result" {
				continue
			}
			if _, keep := intact[block.ToolUseID]; !keep {
				continue
			}
			resStr := ""
			switch c := block.Content.(type) {
			case string:
				resStr = c
			default:
				raw, _ := json.Marshal(c)
				resStr = string(raw)
			}
			sizes = append(sizes, len(cleanAnthropicToolContent(resStr, block.ToolUseID)))
		}
	}
	return sizes
}

// intactTotal sums the verbatim sizes.
//
// @purpose Keeps the planner call readable.
// @param v sizes.
// @returns their total.
// @invariants O(n); 0 for nil.
func intactTotal(v []int) int {
	t := 0
	for _, x := range v {
		t += x
	}
	return t
}

// newestToolResultIDs returns the ids of the newest tool_result blocks across the conversation.
//
// @purpose Marks the results the agent must see verbatim so compaction never touches them.
// @rationale The last few results are the evidence the current turn reasons over; truncating them
// recreates the "cannot see what I just did" failure the history budget exists to prevent.
// @param msgs the conversation messages in request order.
// @returns a set of tool_use ids, holding up to acp.KeepIntactToolResults entries.
// @invariants Scans newest-first, ignores non-user roles and empty ids; acp.KeepIntactToolResults is
// defined once in the acp package as the shared policy constant.
func newestToolResultIDs(msgs []Message) map[string]struct{} {
	out := make(map[string]struct{}, acp.KeepIntactToolResults)
	for i := len(msgs) - 1; i >= 0 && len(out) < acp.KeepIntactToolResults; i-- {
		if strings.ToLower(msgs[i].Role) != "user" {
			continue
		}
		for _, block := range msgs[i].Content.Blocks {
			if block.Type == "tool_result" && block.ToolUseID != "" {
				out[block.ToolUseID] = struct{}{}
				if len(out) >= acp.KeepIntactToolResults {
					break
				}
			}
		}
	}
	return out
}

// cleanAnthropicToolContent sanitizes tool execution result text and strips duplicate turn headers.
func cleanAnthropicToolContent(content, toolUseID string) string {
	s := strings.TrimSpace(content)
	for {
		if strings.HasPrefix(s, "User: [Tool Execution Results]") {
			s = strings.TrimSpace(strings.TrimPrefix(s, "User: [Tool Execution Results]"))
		} else if strings.HasPrefix(s, "[Tool Execution Results]") {
			s = strings.TrimSpace(strings.TrimPrefix(s, "[Tool Execution Results]"))
		} else {
			break
		}
	}
	if toolUseID != "" {
		expectedPrefix := fmt.Sprintf("Tool Output (id: %s):", toolUseID)
		if strings.HasPrefix(s, expectedPrefix) {
			s = strings.TrimSpace(strings.TrimPrefix(s, expectedPrefix))
		}
		expectedErrPrefix := fmt.Sprintf("Tool Error (id: %s):", toolUseID)
		if strings.HasPrefix(s, expectedErrPrefix) {
			s = strings.TrimSpace(strings.TrimPrefix(s, expectedErrPrefix))
		}
	}
	if strings.HasPrefix(s, "Tool Output:") {
		s = strings.TrimSpace(strings.TrimPrefix(s, "Tool Output:"))
	}
	if strings.HasPrefix(s, "Tool Error:") {
		s = strings.TrimSpace(strings.TrimPrefix(s, "Tool Error:"))
	}
	return s
}

// formatUserMessage formats user turns, handling text, images, and tool_result blocks.
func (t *Translator) formatUserMessage(sb *strings.Builder, msg Message, intactToolIDs map[string]struct{}, toolCap, intactCap int) bool {
	if len(msg.Content.Blocks) == 0 {
		if msg.Content.Text != "" {
			trimmed := strings.TrimSpace(msg.Content.Text)
			if strings.HasPrefix(trimmed, "User: [Tool Execution Results]") || strings.HasPrefix(trimmed, "[Tool Execution Results]") {
				cleaned := cleanAnthropicToolContent(trimmed, "")
				curr := strings.TrimSpace(sb.String())
				if !strings.HasSuffix(curr, "[Tool Execution Results]") {
					sb.WriteString("User: [Tool Execution Results]\n")
				}
				sb.WriteString(cleaned)
				sb.WriteString("\n\n")
				return true
			}
			fmt.Fprintf(sb, "User: %s\n\n", msg.Content.Text)
		}
		return false
	}

	var textParts []string
	var toolResults []string
	var hasToolResults bool

	for _, block := range msg.Content.Blocks {
		switch block.Type {
		case "text":
			if block.Text != "" {
				textParts = append(textParts, block.Text)
			}
		case "tool_result":
			hasToolResults = true
			resStr := ""
			switch c := block.Content.(type) {
			case string:
				resStr = c
			default:
				raw, _ := json.Marshal(c)
				resStr = string(raw)
			}
			resStr = cleanAnthropicToolContent(resStr, block.ToolUseID)
			if _, intact := intactToolIDs[block.ToolUseID]; intact {
				// Verbatim results keep their bytes unless even the verbatim share of the budget cannot
				// hold them, so one huge result cannot swallow the whole conversation.
				if intactCap > 0 {
					resStr = acp.CompactToolOutput(resStr, intactCap)
				}
			} else {
				resStr = acp.CompactToolOutput(resStr, toolCap)
			}
			if block.IsError {
				toolResults = append(toolResults, fmt.Sprintf("Tool Error (id: %s): %s", block.ToolUseID, resStr))
			} else {
				toolResults = append(toolResults, fmt.Sprintf("Tool Output (id: %s): %s", block.ToolUseID, resStr))
			}
		case "image":
			// History rendering stays textual by contract; the newest turn's images travel as real
			// ACP image blocks via TranslateWithMedia, which is why this marker says where they were.
			textParts = append(textParts, "[Image Attached]")
		}
	}

	var userParts []string
	if len(textParts) > 0 {
		userParts = append(userParts, strings.Join(textParts, "\n\n"))
	}
	if len(toolResults) > 0 {
		userParts = append(userParts, "[Tool Execution Results]\n"+strings.Join(toolResults, "\n"))
	}

	if len(userParts) > 0 {
		fmt.Fprintf(sb, "User: %s\n\n", strings.Join(userParts, "\n\n"))
	}
	return hasToolResults
}

// formatAssistantMessage formats assistant turns, reconstructing thinking blocks and native tool invocation summaries.
func (t *Translator) formatAssistantMessage(sb *strings.Builder, msg Message) {
	if len(msg.Content.Blocks) == 0 {
		if msg.Content.Text != "" {
			fmt.Fprintf(sb, "Assistant: %s\n\n", msg.Content.Text)
		}
		return
	}

	var textParts []string
	var toolCalls []string

	for _, block := range msg.Content.Blocks {
		switch block.Type {
		case "text":
			if block.Text != "" {
				textParts = append(textParts, block.Text)
			}
		case "thinking":
			if block.Thinking != "" {
				textParts = append(textParts, fmt.Sprintf("[Reasoning: %s]", block.Thinking))
			}
		case "tool_use":
			rawArgs := string(block.Input)
			if rawArgs == "" || rawArgs == "null" {
				rawArgs = "{}"
			}
			toolCalls = append(toolCalls, fmt.Sprintf("[Assistant called tool %s (id: %s) with arguments: %s]", block.Name, block.ID, rawArgs))
		}
	}

	contentStr := strings.Join(textParts, "\n")
	callsStr := strings.Join(toolCalls, "\n")

	if contentStr != "" && callsStr != "" {
		fmt.Fprintf(sb, "Assistant: %s\n%s\n\n", contentStr, callsStr)
	} else if contentStr != "" {
		fmt.Fprintf(sb, "Assistant: %s\n\n", contentStr)
	} else if callsStr != "" {
		fmt.Fprintf(sb, "Assistant: %s\n\n", callsStr)
	}
}

// GenerateThinkingSignature generates a deterministic signature string for an assistant thinking trace.
func GenerateThinkingSignature(thinkingText string) string {
	h := hmac.New(sha256.New, []byte("agy-gateway-thinking-secret"))
	h.Write([]byte(thinkingText))
	return "sig_" + hex.EncodeToString(h.Sum(nil))[:32]
}

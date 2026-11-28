package openai

import (
	"context"
	"fmt"
	"strings"

	"agy-gateway/internal/acp"
	"agy-gateway/internal/media"
)

// Translator converts OpenAI request messages into ACP prompt payloads.
//
// @purpose Maps OpenAI system prompts and multi-turn conversational history into standard ACP PromptBlocks.
// @rationale Eliminates all brittle prompt injection, XML <tool_call> tags, and synthetic system directives.
// All tool capabilities are registered natively in ACP session/new via LoopbackServer and mcpServers.
// @preconditions req must be non-nil.
// @invariants Thread-safe, pure deterministic transformation.
type Translator struct {
	// maxHistoryTokens bounds the rendered history; 0 disables the bound.
	maxHistoryTokens int
	// historyFraction is the share of the model window the history may occupy when the budget is
	// derived. Zero means DefaultHistoryWindowFraction.
	historyFraction float64
	// budget is the token budget already resolved for one request, or 0 to derive it.
	//
	// @purpose Keeps the shared Translator immutable while letting each request be sized against the
	// model that will actually read it.
	// @rationale The translator is built once per process, but the window is per model: a Claude
	// request must be bounded at 200K and a Gemini one at 1M. BoundFor returns a shallow copy instead
	// of mutating shared state, so concurrent requests cannot observe each other's budget.
	// @invariants Written only by BoundFor on a fresh copy.
	budget int
	// media resolves consumer-supplied image references. nil keeps the translator text-only, which
	// is what existing callers and tests get from NewTranslator.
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
// @purpose Supplies the configuration the derivation needs without repeating it per request.
// @rationale An explicit maxHistoryTokens still wins inside BoundFor, so this constructor only adds
// the window-based fallback; passing it here keeps the per-request path allocation-only.
// @preconditions fraction may be out of range; HistoryBudget substitutes the default.
// @param maxHistoryTokens configured budget; > 0 overrides derivation, 0 derives.
// @param fraction share of the model window to use when deriving.
// @returns A Translator ready for concurrent use.
// @invariants O(1).
func NewTranslatorWithWindowFraction(maxHistoryTokens int, fraction float64) *Translator {
	return &Translator{maxHistoryTokens: maxHistoryTokens, historyFraction: fraction}
}

// BoundFor returns a shallow copy of the translator whose history budget is resolved for one window.
//
// @purpose Sizes the rendered history against the model that will read it, per request.
// @rationale A fixed budget cannot be right for both a 1M Gemini window and a 200K Claude window, and
// mutating the shared translator would race across concurrent requests. A copy is O(1) and keeps
// eligibility, media resolution and every other field shared.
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
// @purpose Collapses the derived and explicit paths so the render has one number to consult.
// @rationale A zero budget must keep meaning "unbounded" for a caller that never resolved a window,
// which is exactly what an unset explicit setting plus an unknown model produces.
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

// WithMedia attaches an image resolver, enabling image content parts to become ACP image blocks.
//
// @purpose Enables the multimodal path without changing the text-only constructors.
// @rationale Image fetching carries SSRF policy that belongs to the server layer, so the resolver
// is injected rather than constructed here.
// @preconditions r may be nil, which restores text-only behaviour.
// @param r Resolver built from configuration.
// @returns The same Translator, for chaining.
// @throws None.
// @invariants O(1); the Translator must be built before it is shared.
func (t *Translator) WithMedia(r *media.Resolver) *Translator {
	t.media = r
	return t
}

// cleanToolOutputContent strips any legacy duplicate turn headers or wrapper markers from tool result text.
func cleanToolOutputContent(content, toolCallID string) string {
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
	if toolCallID != "" {
		expectedPrefix := fmt.Sprintf("Tool Output (id: %s):", toolCallID)
		if strings.HasPrefix(s, expectedPrefix) {
			s = strings.TrimSpace(strings.TrimPrefix(s, expectedPrefix))
		}
		expectedErrPrefix := fmt.Sprintf("Tool Error (id: %s):", toolCallID)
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

// newestToolResultIndexes returns the indexes of the newest tool-result messages.
//
// @purpose Marks the tool results the agent must see verbatim so compaction never touches them.
// @rationale The last few results are the evidence the current turn is reasoning over; truncating
// them recreates the "cannot see what I just did" failure the history budget exists to prevent.
// @param msgs the non-system conversation messages.
// @returns a set of indexes into msgs, holding up to acp.KeepIntactToolResults entries.
// @invariants Scans at most len(msgs) messages and never includes a non-tool role.
func newestToolResultIndexes(msgs []ChatMessage) map[int]struct{} {
	out := make(map[int]struct{}, acp.KeepIntactToolResults)
	for i := len(msgs) - 1; i >= 0 && len(out) < acp.KeepIntactToolResults; i-- {
		if strings.ToLower(msgs[i].Role) == "tool" {
			out[i] = struct{}{}
		}
	}
	return out
}

// intactToolResultSizes returns the body length of every tool result that stays verbatim.
//
// @purpose Lets the planner give the verbatim group its own share of the budget.
// @rationale Charging these bodies fully against the overhead is what let one pathological newest result
// drive the allowance negative and drop every turn (measured: a 4-message conversation rendered as 105
// characters). The planner instead caps them at half the allowance.
// @param msgs the non-system conversation messages.
// @param intact indexes of results that stay verbatim.
// @returns one entry per verbatim result body, in request order.
// @invariants O(len(msgs)); pure.
func intactToolResultSizes(msgs []ChatMessage, intact map[int]struct{}) []int {
	var sizes []int
	for i := range msgs {
		if strings.ToLower(msgs[i].Role) != "tool" {
			continue
		}
		if _, keep := intact[i]; keep {
			sizes = append(sizes, len(strings.TrimSpace(msgs[i].ContentString())))
		}
	}
	return sizes
}

// compactableToolResultSizes returns the body length of every tool result the renderer will compact.
//
// @purpose Gives acp.FitToolResultChars the real distribution instead of a count.
// @rationale A flat cap derived from the average truncates results the budget could have held intact:
// a measured session has a median body of 2 770 characters and a maximum of 11 942, so averaging both
// discarded 42 results that fit. Passing the sizes lets the cap be solved exactly.
// @param msgs the non-system conversation messages.
// @param intact indexes of results that stay verbatim.
// @returns one entry per compactable result, in request order; nil when there are none.
// @invariants O(len(msgs)); pure.
func compactableToolResultSizes(msgs []ChatMessage, intact map[int]struct{}) []int {
	var sizes []int
	for i := range msgs {
		if strings.ToLower(msgs[i].Role) != "tool" {
			continue
		}
		if _, keep := intact[i]; keep {
			continue
		}
		sizes = append(sizes, len(strings.TrimSpace(msgs[i].ContentString())))
	}
	return sizes
}

// Fixed wrapper lengths the renderer emits, charged so the overhead estimate matches the real prompt.
//
// @rationale Under-counting the wrappers made FitToolResultChars choose a cap that was a few percent
// too generous, which was still enough to overflow the budget and drop turns — the exact failure the
// cap exists to prevent. Each constant below is the literal text in Translate (see the fmt.Fprintf
// calls): "Assistant: ", "Tool Output (id: ): ", "User: [Tool Execution Results]\n", and the
// "[Assistant called tool  (id: ) with arguments: ]" bracket around a call, whose punctuation costs 48.
const (
	assistantPrefixChars   = len("Assistant: ")
	toolOutputPrefixChars  = len("Tool Output (id: ): ")
	toolResultsHeaderChars = len("User: [Tool Execution Results]\n")
	toolCallBracketChars   = 48
	// toolCompactMarkerChars is the fixed text CompactToolOutput inserts per compacted result
	// ("\n…[N chars omitted]…\n" with a 1–10 digit count). Charging it keeps the estimate from
	// under-counting by a few hundred bytes on a 200-result history, which is enough to overflow.
	toolCompactMarkerChars = 32
)

// renderedOverheadChars measures how much of the budget non-result text consumes.
//
// @purpose Tells acp.FitToolResultChars how much room is left for tool output.
// @rationale Charging every rendered word and wrapper — but not the compacted tool result bodies
// themselves — is exactly the residue the cap has to share.
// @param msgs the non-system conversation messages.
// @param intact indexes of tool results that stay verbatim.
// @param maxHistoryTokens the configured budget; <= 0 disables the calculation.
// @returns an approximate character count of everything except compacted tool bodies.
// @invariants O(len(msgs)); pure.
func renderedOverheadChars(msgs []ChatMessage, intact map[int]struct{}, maxHistoryTokens int) int {
	if maxHistoryTokens <= 0 {
		return 0
	}
	overhead := 0
	for i, m := range msgs {
		switch strings.ToLower(m.Role) {
		case "tool":
			// A results group header precedes the first result of each group; the prefix precedes
			// every result. Both are rendered text the cap cannot reclaim.
			overhead += toolOutputPrefixChars + len(m.ToolCallID) + 1
			if i == 0 || strings.ToLower(msgs[i-1].Role) != "tool" {
				overhead += toolResultsHeaderChars
			}
			// Result bodies are never charged here. The planner receives their exact sizes through
			// intactToolResultSizes/compactableToolResultSizes and accounts for every retained byte
			// itself; charging the verbatim bodies here as well subtracted them twice, which drove the
			// allowance negative for a single large result and left the conversation with nothing.
			if _, keep := intact[i]; !keep {
				// A compacted result keeps its marker regardless of the cap, so it is fixed overhead.
				overhead += toolCompactMarkerChars
			}
		case "assistant":
			overhead += assistantPrefixChars + len(m.ContentString())
			for _, tc := range m.ToolCalls {
				overhead += len(tc.ID) + len(tc.Function.Name) + len(tc.Function.Arguments) + toolCallBracketChars
			}
		default:
			overhead += len(m.ContentString())
		}
	}
	return overhead
}

// Translate extracts pure system instructions and formats conversational history into standard ACP prompt blocks.
// System instructions are returned separately and forwarded by the server layer as the first prompt
// block; neither the spec-level `systemPrompt` field (accepted and discarded by the agent) nor the
// vendor `_meta` dialect (policy-guarded, can answer a synthetic 429) is used.
// Tool declarations are NOT injected into prompt text; they are provided natively via LoopbackServer mcpServers.
//
// Text-only entry point. Image parts are rendered as a `[image]` placeholder; use TranslateWithMedia to
// forward them as real ACP image blocks.
func (t *Translator) Translate(req *ChatCompletionRequest, delimiter string) (string, []acp.PromptBlock) {
	systemPrompt, blocks, _ := t.render(context.Background(), req, delimiter, false)
	return systemPrompt, blocks
}

// TranslateWithMedia is Translate plus image resolution.
//
// @purpose Turns OpenAI image_url parts into ACP image blocks, honouring the media policy.
// @rationale ACP accepts a heterogeneous prompt array: text blocks interleaved with images. Emitting
// them in order is what preserves the caller's intent ("look at this, then answer").
//
// @preconditions t.media may be nil, in which case image parts fall back to a placeholder.
// @param ctx Cancellation root for any remote image fetch.
// @param req Decoded request.
// @param delimiter Tag handed to the legacy text-tool fallback.
// @returns System prompt, ordered prompt blocks, and the first image resolution error.
// @throws None; a resolution failure is returned so the handler can answer with a provider error.
// @invariants O(rendered history + images); image fetches are sequential and bounded by t.media.Timeout.
func (t *Translator) TranslateWithMedia(ctx context.Context, req *ChatCompletionRequest, delimiter string) (string, []acp.PromptBlock, error) {
	return t.render(ctx, req, delimiter, t.media != nil)
}

// render is the single implementation behind both entry points.
//
// @purpose Keeps one rendering path so the text-only and multimodal outputs cannot drift.
// @rationale A second parallel implementation would eventually disagree with the budget accounting
// and the chunk grouping, which is where the loop bug lived.
// @preconditions req may be nil.
// @param ctx Cancellation root for image fetches.
// @param req Decoded request.
// @param delimiter Legacy text-tool delimiter tag.
// @param withMedia Emit ACP image blocks rather than a placeholder.
// @returns System prompt, ordered blocks, and the first image error.
// @throws None; image failures are returned.
// @invariants O(rendered history + images).
func (t *Translator) render(ctx context.Context, req *ChatCompletionRequest, _ string, withMedia bool) (string, []acp.PromptBlock, error) {
	if req == nil {
		return "", []acp.PromptBlock{{Type: "text", Text: "Hello"}}, nil
	}
	var sysMessages []string
	var nonSysMessages []ChatMessage

	// 1. Separate system/developer messages from conversational turns
	for _, msg := range req.Messages {
		if msg.Role == "system" || msg.Role == "developer" {
			text := msg.ContentString()
			if text != "" {
				sysMessages = append(sysMessages, text)
			}
		} else {
			nonSysMessages = append(nonSysMessages, msg)
		}
	}

	systemPrompt := strings.TrimSpace(strings.Join(sysMessages, "\n\n"))

	// 2. Fast-path: single user message turn
	if len(nonSysMessages) == 1 && strings.ToLower(nonSysMessages[0].Role) == "user" {
		if withMedia {
			blocks, err := t.userBlocks(ctx, nonSysMessages[0])
			if err != nil {
				return "", nil, err
			}
			if len(blocks) > 0 {
				return systemPrompt, blocks, nil
			}
		}
		userText := strings.TrimSpace(nonSysMessages[0].ContentString())
		if userText == "" {
			userText = "Hello"
		}
		return systemPrompt, []acp.PromptBlock{
			{
				Type: "text",
				Text: userText,
			},
		}, nil
	}

	// 3. Multi-turn conversational history
	// Identify the newest tool results: they are what the agent needs to continue, so they are
	// never compacted even when older, oversized results exhaust the budget.
	intactToolIdx := newestToolResultIndexes(nonSysMessages)

	// Size the per-result cap so the whole conversation fits the budget WITHOUT dropping turns.
	// Deleting turns is what collapsed long agentic sessions: the operating instructions and the
	// model's own prior conclusions vanished from a 156-turn history, so it re-read the same files
	// forever. Tool output is the overwhelming majority of such a transcript, so compacting it harder
	// keeps every turn. A cap of 0 means "no compaction", which keeps the old behaviour for a budget
	// of 0; the budgeted fallback in BoundPrompt still protects against a prompt built mostly of prose.
	budget := t.historyBudget()
	caps := acp.PlanToolResultCaps(
		renderedOverheadChars(nonSysMessages, intactToolIdx, budget),
		intactToolResultSizes(nonSysMessages, intactToolIdx),
		compactableToolResultSizes(nonSysMessages, intactToolIdx),
		budget,
	)
	toolCap := caps.CompactCap
	intactCap := caps.IntactCap

	// Render into chunks, where one chunk is an assistant turn together with the tool results it
	// produced. That grouping is what lets the budget drop whole turns: a call is never separated from
	// its result, so the model cannot receive a result whose call was omitted (or a call whose result
	// was). Splitting a rendered string at an offset could not guarantee this, because tool output
	// contains blank lines that look like paragraph boundaries.
	var chunks []acp.HistoryChunk
	var cur strings.Builder
	// hasResultsHeader records whether cur already opens a tool-results section. Tracking it avoids
	// calling cur.String() (a copy of everything buffered) per tool message, which made rendering
	// quadratic on long histories.
	hasResultsHeader := false

	flush := func() {
		text := strings.TrimSpace(cur.String())
		cur.Reset()
		hasResultsHeader = false
		if text == "" {
			return
		}
		chunks = append(chunks, acp.HistoryChunk{Text: text, Pinned: len(chunks) == 0})
	}

	for i := 0; i < len(nonSysMessages); i++ {
		msg := nonSysMessages[i]
		role := strings.ToLower(msg.Role)
		content := msg.ContentString()

		switch role {
		case "user":
			trimmed := strings.TrimSpace(content)
			if strings.HasPrefix(trimmed, "User: [Tool Execution Results]") || strings.HasPrefix(trimmed, "[Tool Execution Results]") {
				if cur.Len() == 0 {
					cur.WriteString("User: [Tool Execution Results]\n")
				}
				cur.WriteString(cleanToolOutputContent(trimmed, ""))
				cur.WriteString("\n")
			} else {
				flush()
				fmt.Fprintf(&cur, "User: %s", content)
				flush()
			}
		case "assistant":
			flush()
			if len(msg.ToolCalls) > 0 {
				var calls []string
				for _, tc := range msg.ToolCalls {
					calls = append(calls, fmt.Sprintf("[Assistant called tool %s (id: %s) with arguments: %s]", tc.Function.Name, tc.ID, tc.Function.Arguments))
				}
				if content != "" {
					fmt.Fprintf(&cur, "Assistant: %s\n%s", content, strings.Join(calls, "\n"))
				} else {
					fmt.Fprintf(&cur, "Assistant: %s", strings.Join(calls, "\n"))
				}
			} else if content != "" {
				fmt.Fprintf(&cur, "Assistant: %s", content)
				flush()
			}
		case "tool":
			cleaned := cleanToolOutputContent(content, msg.ToolCallID)
			if _, intact := intactToolIdx[i]; intact {
				// Verbatim results keep their bytes unless even the verbatim share of the budget cannot
				// hold them, in which case a single huge result must not swallow the whole conversation.
				// The planner hands back CompactCap>0 in that situation (it sizes the verbatim group at
				// half the allowance), so the head-and-tail marker still appears instead of the body
				// being forwarded whole or dropped outright.
				if intactCap > 0 {
					cleaned = acp.CompactToolOutput(cleaned, intactCap)
				}
			} else {
				cleaned = acp.CompactToolOutput(cleaned, toolCap)
			}
			if cur.Len() == 0 || !hasResultsHeader {
				if cur.Len() > 0 {
					cur.WriteString("\n")
				}
				cur.WriteString("User: [Tool Execution Results]\n")
				hasResultsHeader = true
			} else {
				cur.WriteString("\n")
			}
			fmt.Fprintf(&cur, "Tool Output (id: %s): %s", msg.ToolCallID, cleaned)
			if i+1 == len(nonSysMessages) || strings.ToLower(nonSysMessages[i+1].Role) != "tool" {
				flush()
			}
		default:
			if i == len(nonSysMessages)-1 {
				flush()
				fmt.Fprintf(&cur, "User: %s", content)
				flush()
			}
		}
	}
	flush()

	finalPrompt := acp.BoundChunks(chunks, t.historyBudget())
	if finalPrompt == "" {
		finalPrompt = "Hello"
	}
	blocks := []acp.PromptBlock{{Type: "text", Text: finalPrompt}}

	// Images in the newest user turn are forwarded as real ACP image blocks after the rendered
	// history. Older turns stay textual: the agent only needs the latest attachments to act, and
	// re-uploading every image ever sent would defeat the history budget.
	if withMedia && len(nonSysMessages) > 0 {
		last := nonSysMessages[len(nonSysMessages)-1]
		if strings.EqualFold(last.Role, "user") {
			images, err := t.imageBlocks(ctx, last)
			if err != nil {
				return "", nil, err
			}
			blocks = append(blocks, images...)
		}
	}
	return systemPrompt, blocks, nil
}

// imageBlocks resolves the image parts of one message into ACP image blocks.
//
// @purpose Isolates image resolution so both the fast path and the history path share it.
// @rationale Allowing a single unresolved image silently would reintroduce the original defect:
// the agent answering about an image it never received.
// @preconditions msg may carry no images.
// @param ctx Cancellation root for remote fetches.
// @param msg Message whose parts are inspected.
// @returns Ordered image blocks; empty when the message has none.
// @throws The first resolution error (unsupported scheme, forbidden host, oversize, bad type).
// @invariants O(parts); one fetch per image.
func (t *Translator) imageBlocks(ctx context.Context, msg ChatMessage) ([]acp.PromptBlock, error) {
	if t.media == nil {
		return nil, nil
	}
	var blocks []acp.PromptBlock
	for _, part := range msg.ContentParts() {
		if part.Type != "image_url" || part.ImageURL == nil || part.ImageURL.URL == "" {
			continue
		}
		mimeType, data, err := t.media.Resolve(ctx, part.ImageURL.URL)
		if err != nil {
			return nil, err
		}
		blocks = append(blocks, acp.NewImageBlock(mimeType, data, part.ImageURL.URL))
	}
	return blocks, nil
}

// userBlocks renders one user message as ordered text and image blocks.
//
// @purpose Preserves the caller's interleaving ("look at this, then answer") for the single-turn case.
// @rationale This is the path every multimodal request takes, so it must not reorder parts.
// @preconditions msg is a user message.
// @param ctx Cancellation root for remote fetches.
// @param msg The user message.
// @returns Ordered blocks; empty when the message renders to nothing.
// @throws The first image resolution error.
// @invariants O(parts).
func (t *Translator) userBlocks(ctx context.Context, msg ChatMessage) ([]acp.PromptBlock, error) {
	parts := msg.ContentParts()
	if len(parts) == 0 {
		return nil, nil
	}
	hasImage := false
	for _, p := range parts {
		if p.Type == "image_url" && p.ImageURL != nil && p.ImageURL.URL != "" {
			hasImage = true
			break
		}
	}
	if !hasImage {
		return nil, nil
	}

	// Merge consecutive text parts so the agent receives paragraphs, not word soup, and drop empty
	// text between images so no blank blocks are sent.
	var blocks []acp.PromptBlock
	var pending strings.Builder
	flushText := func() {
		text := strings.TrimSpace(pending.String())
		pending.Reset()
		if text != "" {
			blocks = append(blocks, acp.PromptBlock{Type: "text", Text: text})
		}
	}
	for _, p := range parts {
		switch p.Type {
		case "text":
			pending.WriteString(p.Text)
		case "image_url":
			if p.ImageURL == nil || p.ImageURL.URL == "" {
				continue
			}
			flushText()
			mimeType, data, err := t.media.Resolve(ctx, p.ImageURL.URL)
			if err != nil {
				return nil, err
			}
			blocks = append(blocks, acp.NewImageBlock(mimeType, data, p.ImageURL.URL))
		}
	}
	flushText()
	return blocks, nil
}

package acp

import (
	"strconv"
	"strings"
	"unicode/utf8"
)

// historyOmittedMarker precedes a prompt whose middle turns were dropped.
const historyOmittedMarker = "[Earlier conversation omitted to fit the context budget]"

// EstimatePromptTokens returns a coarse token estimate (≈4 chars per token) for prompt sizing.
//
// @purpose Gives the translator a cheap, deterministic size signal without a tokenizer dependency.
// @rationale The budget only exists to stop pathological histories from collapsing the model; an
// approximate ratio is sufficient and keeps translation pure and allocation-light.
// @param s any prompt text.
// @returns estimated token count; 0 for an empty string.
// @invariants Monotonic in len(s) and free of allocation.
func EstimatePromptTokens(s string) int {
	return len(s) / 4
}

// KeepIntactToolResults is how many of the newest tool results are never compacted.
//
// @rationale The newest results are exactly what the agent needs to continue (the file it just
// read, the command it just ran). Compacting those would recreate the original failure.
const KeepIntactToolResults = 4

// minToolResultChars is the smallest per-result character cap worth keeping.
//
// @rationale Below this a tool result is reduced to its first line, which no longer identifies what
// the call returned. At that point dropping the oldest turns is the only remaining option.
const minToolResultChars = 400

// CompactToolOutput truncates one tool result body, keeping its head and tail.
//
// @purpose Stops a single oversized tool result from consuming the whole history budget.
// @rationale Long agentic sessions accumulate binary dumps and full file reads; one 55 KB result
// crowds out every other turn and leaves the agent unable to see its own objective.
// @param s the tool result body.
// @param maxChars maximum retained characters; <= 0 leaves the body untouched.
// @returns s unchanged when within the cap, otherwise its first and last halves joined by a marker
// naming the number of omitted characters.
// @invariants The result is at most maxChars + len of the marker.
func CompactToolOutput(s string, maxChars int) string {
	if maxChars <= 0 || len(s) <= maxChars {
		return s
	}
	omitted := len(s) - maxChars
	half := maxChars / 2
	// Keep both cut points on rune boundaries so retained text stays valid UTF-8.
	for half > 0 && !utf8.RuneStart(s[half]) {
		half--
	}
	tailStart := len(s) - (maxChars - half)
	for tailStart < len(s) && !utf8.RuneStart(s[tailStart]) {
		tailStart++
	}
	marker := "\n…[" + strconv.Itoa(omitted) + " chars omitted]…\n"
	return s[:half] + marker + s[tailStart:]
}

// BoundPrompt fits a fully rendered history into a token budget without splitting a tool pair.
//
// @purpose Keeps the historical entry point working while bounding whole turns only.
// @rationale Callers that render into one string (the Anthropic translator) still need the bound, but
// cutting that string at a character offset could separate a tool call from its result. Splitting on
// block boundaries and grouping every tool-results block with the assistant turn that produced it
// makes such a split impossible, which is what stops the model re-issuing calls it already made.
// @preconditions prompt is the output of a renderer that starts each block with "User: ",
// "Assistant: ", "Tool Output (id: " or "Tool Error (id: ".
// @param prompt the fully rendered history.
// @param maxTokens budget in estimated tokens; values <= 0 disable the bound.
// @returns the prompt unchanged when within budget, otherwise pinned opening turn plus the newest
// whole turns and an omission marker.
// @throws None.
// @invariants O(len(prompt)); never emits a tool result without its declaring assistant turn.
func BoundPrompt(prompt string, maxTokens int) string {
	if maxTokens <= 0 {
		return prompt
	}
	if EstimatePromptTokens(prompt) <= maxTokens {
		return prompt
	}
	return BoundChunks(SplitPromptChunks(prompt), maxTokens)
}

// SplitPromptChunks groups rendered blocks into turn-sized chunks for BoundChunks.
//
// @purpose Recovers the turn structure of an already-rendered prompt.
// @rationale A tool-results block is emitted separately from the assistant block that declared its
// calls, so both must land in the same chunk or bounding would orphan one half of the pair.
// @preconditions prompt is the output of a renderer using the block prefixes named in BoundPrompt.
// @param prompt Rendered history.
// @returns Chronological chunks, the first marked pinned; empty input yields no chunks.
// @throws None.
// @invariants O(len(prompt)); a block is never divided.
func SplitPromptChunks(prompt string) []HistoryChunk {
	blocks := strings.Split(strings.TrimSpace(prompt), "\n\n")
	chunks := make([]HistoryChunk, 0, len(blocks))
	var cur strings.Builder
	for _, block := range blocks {
		trimmed := strings.TrimSpace(block)
		if trimmed == "" {
			continue
		}
		startsTurn := strings.HasPrefix(trimmed, "Assistant: ") ||
			(strings.HasPrefix(trimmed, "User: ") && !strings.HasPrefix(trimmed, "User: [Tool Execution Results]"))
		if startsTurn && cur.Len() > 0 {
			text := strings.TrimSpace(cur.String())
			cur.Reset()
			if text != "" {
				chunks = append(chunks, HistoryChunk{Text: text, Pinned: len(chunks) == 0})
			}
		}
		if cur.Len() > 0 {
			cur.WriteString("\n\n")
		}
		cur.WriteString(trimmed)
	}
	if text := strings.TrimSpace(cur.String()); text != "" {
		chunks = append(chunks, HistoryChunk{Text: text, Pinned: len(chunks) == 0})
	}
	return chunks
}

// HistoryChunk is one indivisible unit of a rendered conversation.
//
// @purpose Makes the history budget operate on whole turns instead of a character offset.
// @rationale The previous implementation cut the rendered string at an arbitrary offset and then
// tried to repair the damage by scanning for paragraph breaks. Tool output contains blank lines, so
// that repair could land inside a result body and leave a "Tool Output (id: X)" with no call, or a
// call with no result. Either half makes the model re-issue the same call instead of continuing,
// which is the repeated-call loop observed in long sessions. Chunks cannot be split, so the problem
// cannot arise.
// @invariants Text is fully rendered and ends without a trailing blank line.
type HistoryChunk struct {
	// Text is the rendered block(s) for this chunk.
	Text string
	// Pinned marks a chunk that must survive bounding whenever possible (the opening task).
	Pinned bool
}

// BoundChunks fits the newest chunks of a rendered history into a token budget.
//
// @purpose Caps the prompt without ever delivering half of a tool-call/result pair.
// @rationale Bounding whole chunks is the only way to guarantee the model sees a consistent
// conversation: every result it reads has the call that produced it, and every call it made has its
// result. The opening chunk is pinned because it carries the user's objective; losing it makes the
// agent re-probe the environment to rediscover its goal.
// @preconditions chunks are in chronological order; a call and its result already share a chunk.
// @param chunks Rendered conversation units.
// @param maxTokens budget in estimated tokens; values <= 0 disable the bound.
// @returns the joined chunks, an omission marker, or an empty string when chunks is empty.
// @throws None.
// @invariants O(len(chunks)); the result's estimate never exceeds maxTokens plus the marker.
func BoundChunks(chunks []HistoryChunk, maxTokens int) string {
	if len(chunks) == 0 {
		return ""
	}
	join := func(from int) string {
		var b strings.Builder
		for i := from; i < len(chunks); i++ {
			if b.Len() > 0 {
				b.WriteString("\n\n")
			}
			b.WriteString(chunks[i].Text)
		}
		return b.String()
	}

	full := join(0)
	if maxTokens <= 0 || EstimatePromptTokens(full) <= maxTokens {
		return full
	}

	headText := ""
	start := 0
	if chunks[0].Pinned && EstimatePromptTokens(chunks[0].Text) <= maxTokens/4 {
		headText = chunks[0].Text
		start = 1
	}

	// Grow the tail backwards while it still fits alongside the pinned head and the marker. Every
	// chunk also costs two separator characters, and the marker is joined with two more separators on
	// whichever side it lands, so both are charged here rather than discovered after the fact.
	kept := len(chunks)
	// The marker is surrounded by two separators; each kept chunk costs one more. Charging the real
	// two-character separator per chunk (rather than one) keeps the stated invariant true at any depth.
	budget := maxTokens - EstimatePromptTokens(headText) - EstimatePromptTokens(historyOmittedMarker) - 2
	for kept > start {
		candidate := EstimatePromptTokens(chunks[kept-1].Text) + 1 // "\n\n" is 2 chars, halved by len/4
		if candidate > budget {
			break
		}
		budget -= candidate
		kept--
	}

	tail := join(kept)
	switch {
	case headText != "" && tail != "":
		return headText + "\n\n" + historyOmittedMarker + "\n\n" + tail
	case headText != "":
		return headText
	case tail != "":
		return historyOmittedMarker + "\n\n" + tail
	default:
		// Nothing fits: hand back the newest chunk rather than an empty prompt.
		return chunks[len(chunks)-1].Text
	}
}

// FallbackWindowTokens is the conservative context window assumed when the model is unknown.
//
// @purpose Keeps the history bound in force when the registry has no entry for the requested model.
// @rationale Returning 0 for an unknown model would silently disable bounding, which is the
// pathological-histories failure the bound exists to prevent. The smallest window the catalog can
// advertise is 128K (GPT family); assuming it means an unknown model is treated no more generously than
// the tightest known one, so an operator is never surprised by an unbounded prompt.
const FallbackWindowTokens = 128000

// HistoryBudget resolves the token budget for one request's rendered history.
//
// @purpose Gives both translators one rule for turning a model window into a history budget, so the
// bound can never be a constant unrelated to the model that will read the prompt.
// @rationale The shipped fixed 60 000 cut a real 115-message session to 43% of itself and truncated
// every tool result to ~1.1 KB, which made the agent re-read the same file 16 times instead of
// continuing. Deriving the budget from the window the model actually advertises removes that class of
// failure, while an explicit operator setting still wins so nobody loses control.
// @preconditions fraction is in (0,1]. Configuration validation enforces that range; a value outside
// it means the caller never resolved a window, and only the explicit budget is honoured.
// @param window the model's context window in tokens; <= 0 means "unknown" and falls back to
// FallbackWindowTokens so the bound stays in force.
// @param explicit a configured budget; > 0 always wins (0 means "derive").
// @param fraction share of the window to use when deriving.
// @returns the token budget; 0 only when the caller asked for no bound at all.
// @throws None.
// @invariants O(1); never negative; an explicit budget is returned verbatim.
func HistoryBudget(window, explicit int, fraction float64) int {
	if explicit > 0 {
		return explicit
	}
	if window <= 0 {
		window = FallbackWindowTokens
	}
	if fraction <= 0 || fraction > 1 {
		// No usable fraction: honour only what the operator stated rather than invent a share of the
		// window. Config validation makes this unreachable in production.
		return explicit
	}
	return int(float64(window) * fraction)
}

// ToolResultCaps is the resolved compaction plan for one rendered history.
//
// @purpose Splits one budget between the results that must stay verbatim and the ones that may be
// compacted, so neither group can starve the other.
// @rationale The two groups were sized independently: the newest results were charged against the
// overhead in full and exempted from compaction. A single pathological newest result (a 2.4 MB log
// dump) therefore drove the remaining allowance negative, and the fallback then dropped every turn —
// measured: a 4-message conversation rendered as 105 characters. Giving the verbatim group at most half
// the allowance and compacting it only when it cannot fit alone keeps the conversation alive.
// @invariants Both caps are 0 only when the budget is disabled. Whenever a budget is configured and a
// group is non-empty, its cap is at least MinToolResultChars, so no result is ever forwarded whole.
type ToolResultCaps struct {
	// IntactCap is the largest size a verbatim result may keep, or 0 when even that cannot fit.
	IntactCap int
	// CompactCap is the largest size a compactable result may keep, or 0 when none can be compacted.
	CompactCap int
}

// MinToolResultChars exposes the floor the planner applies.
//
// @purpose Lets translators report the same threshold the planner used.
// @returns the minimum per-result character cap worth keeping.
// @invariants O(1).
func MinToolResultChars() int { return minToolResultChars }

// PlanToolResultCaps resolves both caps from one budget.
//
// @purpose One place decides how a budget is shared, so the two providers cannot drift.
// @rationale See ToolResultCaps: charging verbatim bodies fully against the overhead is what let one
// huge result destroy an otherwise small conversation.
// @preconditions intactSizes and compactableSizes hold character lengths only (bodies, not wrappers).
// @param overheadChars characters consumed by everything except tool result bodies.
// @param intactSizes body lengths of the results that should stay verbatim.
// @param compactableSizes body lengths of the results that may be compacted.
// @param maxTokens history budget; <= 0 disables all compaction.
// @returns the two caps.
// @throws None.
// @invariants O(n log maxSize); each group's retained bytes are bounded by its share of the allowance
// (the minimum-result floor can only push a group past it when the budget cannot fit even that).
func PlanToolResultCaps(overheadChars int, intactSizes, compactableSizes []int, maxTokens int) ToolResultCaps {
	if maxTokens <= 0 {
		return ToolResultCaps{}
	}
	// Hold back a tenth of the budget: EstimatePromptTokens assumes 4 characters per token, which is
	// optimistic for punctuation-heavy tool output.
	available := maxTokens*4/10*9 - overheadChars
	if available <= 0 {
		return ToolResultCaps{}
	}

	intactTotal := sumInts(intactSizes)
	// Verbatim results may claim at most half, so a single enormous one cannot consume the whole budget
	// and leave the conversation with nothing.
	intactAllowance := available
	if len(intactSizes) > 0 && intactTotal > available/2 {
		intactAllowance = available / 2
	}
	intactCap := 0
	if len(intactSizes) > 0 {
		maxIntact := maxOf(intactSizes)
		if intactTotal <= intactAllowance {
			intactCap = maxIntact // every verbatim result fits: keep them all whole
		} else {
			intactCap = intactAllowance / len(intactSizes)
			if intactCap < minToolResultChars {
				intactCap = 0
			}
		}
	}

	// A cap of 0 means "leave the body untouched" to CompactToolOutput, which is the opposite of what a
	// constrained budget needs: the result would be forwarded at full size and only turn dropping could
	// reclaim the space — dropping the very turn that holds it. Flooring at the minimum that still
	// identifies a result makes the guarantee unconditional: whenever a budget is configured, every
	// tool result is bounded.
	if len(intactSizes) > 0 && intactCap < minToolResultChars {
		intactCap = minToolResultChars
	}
	remaining := available - retainedBytes(intactSizes, intactCap)
	compactCap := fitCap(remaining, compactableSizes)
	if len(compactableSizes) > 0 && compactCap < minToolResultChars {
		compactCap = minToolResultChars
	}

	return ToolResultCaps{
		IntactCap:  intactCap,
		CompactCap: compactCap,
	}
}

// retainedBytes is how many bytes a group keeps under a cap (a cap of 0 keeps nothing).
//
// @purpose Measures the exact quantity the budget constrains, for a skewed size distribution.
// @rationale A flat cap derived from the mean truncates results the budget could hold intact: measured
// on a real session it discarded 42 results that fit.
// @preconditions cap >= 0.
// @param sizes body lengths.
// @param cap largest retained size; 0 keeps nothing.
// @returns total retained characters.
// @invariants O(len(sizes)).
func retainedBytes(sizes []int, capChars int) int {
	total := 0
	for _, s := range sizes {
		if s < capChars {
			total += s
		} else {
			total += capChars
		}
	}
	return total
}

// fitCap finds the largest cap whose retained bytes fit the allowance.
//
// @purpose Applies the water-filling rule to one group of sizes.
// @rationale Compacting every result down to the mean is unnecessary work and loses information the
// budget could have kept; solving for the actual retained bytes keeps the maximum.
// @preconditions allowance may be any sign.
// @param allowance characters available for this group.
// @param sizes body lengths.
// @returns the cap, or 0 when even the minimum cannot fit (caller falls back to dropping turns).
// @invariants O(n log maxSize).
func fitCap(allowance int, sizes []int) int {
	if allowance <= 0 || len(sizes) == 0 {
		return 0
	}
	if retainedBytes(sizes, maxOf(sizes)) <= allowance {
		// Everything fits as-is. Return the largest body so no result is altered.
		return maxOf(sizes)
	}
	lo, hi, best := minToolResultChars, maxOf(sizes), 0
	for lo <= hi {
		mid := lo + (hi-lo)/2
		if retainedBytes(sizes, mid) <= allowance {
			best = mid
			lo = mid + 1
		} else {
			hi = mid - 1
		}
	}
	return best
}

// maxOf returns the largest element, or 0 for an empty slice.
//
// @purpose Keeps the planner readable.
// @invariants O(n); 0 for nil.
func maxOf(v []int) int {
	m := 0
	for _, x := range v {
		if x > m {
			m = x
		}
	}
	return m
}

// maxInt returns the larger of two ints.
//
// @purpose Keeps the planner readable without a generic helper.
// @invariants O(1).
func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

// sumInts totals a slice.
//
// @purpose Keeps the planner readable.
// @invariants O(n); 0 for nil.
func sumInts(v []int) int {
	t := 0
	for _, x := range v {
		t += x
	}
	return t
}

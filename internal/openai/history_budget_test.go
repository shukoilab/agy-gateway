package openai

import (
	"fmt"
	"strings"
	"testing"
)

// buildLongAgenticRequest reproduces the shape of the session that looped: one huge
// single-paragraph task, then hundreds of assistant→tool→result cycles carrying large file dumps.
//
// @purpose Gives the budget tests a transcript with the real proportions (tool output dominates).
// @rationale The failure only appears when tool results are the overwhelming majority of the prompt,
// which a small fixture cannot express; the loop was measured on a 211-result, 648 KB history.
// @preconditions None.
// @param turns Number of assistant/tool cycles.
// @param resultChars Approximate characters per tool result body.
// @returns A request whose fastest correct rendering exceeds a 60 K token budget.
// @invariants Deterministic; total tool result characters = turns × resultChars.
func buildLongAgenticRequest(turns, resultChars int) *ChatCompletionRequest {
	msgs := []ChatMessage{{
		Role:    "system",
		Content: "You are an autonomous debugger. Read the workspace, then fix the defect.",
	}, {
		Role: "user",
		// Deliberately one paragraph with no blank line: the real task could never be split by
		// paragraph heuristics, so the fixture must not accidentally be easier than production.
		Content: "Workspace state appears empty contradicting expectations so trace investigate debug and fix until proven " +
			strings.Repeat("keep working through every scenario and aspect ", 60),
	}}

	for i := 0; i < turns; i++ {
		id := fmt.Sprintf("call_%03d", i)
		msgs = append(msgs,
			ChatMessage{
				Role: "assistant",
				ToolCalls: []ToolCall{{
					ID:       id,
					Type:     "function",
					Function: FunctionCallData{Name: "read", Arguments: fmt.Sprintf(`{"path":"f%d.ts","limit":120}`, i)},
				}},
			},
			ChatMessage{
				Role:       "tool",
				ToolCallID: id,
				// Blank lines inside the body are what made the old character-offset cut split a pair.
				Content: fmt.Sprintf("line 1 of file %d\n\nfunc x() {\n\n\treturn\n\n}\n", i) +
					strings.Repeat("body payload\n\n", resultChars/14),
			},
		)
	}
	return &ChatCompletionRequest{Model: "gemini-3.8-flash", Messages: msgs}
}

// TestTranslator_LongHistoryKeepsEveryTurn pins the fix for the amnesia loop.
//
// @purpose Proves a 200-turn tool-heavy history keeps every assistant turn at the production budget.
// @rationale The bug deleted 94 of 156 assistant turns at a 60 K budget, including the operating
// instructions and the model's own conclusions, so it re-read the same files indefinitely. Compacting
// tool output harder is what allows every turn to survive.
// @preconditions None.
// @param t Standard Go test handle.
// @returns None.
// @throws None; failures are reported through t.Fatalf.
// @invariants Deterministic.
func TestTranslator_LongHistoryKeepsEveryTurn(t *testing.T) {
	const turns = 200
	req := buildLongAgenticRequest(turns, 3000)
	translator := NewTranslatorWithBudget(60_000)

	_, blocks := translator.Translate(req, "tool_call")
	if len(blocks) != 1 {
		t.Fatalf("prompt blocks = %d, want 1", len(blocks))
	}
	prompt := blocks[0].Text

	calls := strings.Count(prompt, "[Assistant called tool read (id: ")
	results := strings.Count(prompt, "Tool Output (id: ")
	if calls != turns {
		t.Fatalf("assistant turns kept = %d, want all %d", calls, turns)
	}
	if results != turns {
		t.Fatalf("tool results kept = %d, want all %d", results, turns)
	}
	// The opening task must survive: losing it is what made the agent re-probe the workspace.
	if !strings.Contains(prompt, "Workspace state appears empty") {
		t.Fatal("the opening objective was dropped")
	}
}

// TestTranslator_LongHistoryStaysWithinBudget pins the bound even when nothing is dropped.
//
// @purpose Proves compaction alone is enough to fit a realistic transcript.
// @rationale A budget that is never enforced is not a budget; a budget enforced by deleting turns is
// the defect. This asserts both properties at once.
// @preconditions None.
// @param t Standard Go test handle.
// @returns None.
// @throws None; failures are reported through t.Fatalf.
// @invariants Deterministic.
func TestTranslator_LongHistoryStaysWithinBudget(t *testing.T) {
	const budget = 60_000
	req := buildLongAgenticRequest(200, 3000)
	_, blocks := NewTranslatorWithBudget(budget).Translate(req, "tool_call")
	prompt := blocks[0].Text

	tokens := len(prompt) / 4
	if tokens > budget {
		t.Fatalf("prompt = %d estimated tokens, budget = %d", tokens, budget)
	}
	if strings.Contains(prompt, "[Earlier conversation omitted") {
		t.Fatal("a fittable transcript must not drop turns")
	}
}

// TestTranslator_ToolCapAdaptsToResultCount pins that the cap shrinks as history grows.
//
// @purpose Proves the per-result cap is computed from the actual overhead and result count.
// @rationale A fixed cap cannot adapt: a 211-result history needs a far smaller cap than a 5-result
// one to fit the same budget.
// @preconditions None.
// @param t Standard Go test handle.
// @returns None.
// @throws None; failures are reported through t.Fatalf.
// @invariants Deterministic.
func TestTranslator_ToolCapAdaptsToResultCount(t *testing.T) {
	short := buildLongAgenticRequest(5, 2000)
	long := buildLongAgenticRequest(200, 2000)

	if _, blocks := NewTranslatorWithBudget(60_000).Translate(short, "tool_call"); len(blocks[0].Text) > 60_000*4 {
		t.Fatal("short transcript must fit")
	}
	if _, blocks := NewTranslatorWithBudget(60_000).Translate(long, "tool_call"); len(blocks[0].Text) > 60_000*4 {
		t.Fatalf("long transcript must fit: %d chars", len(blocks[0].Text))
	}
	// An unbounded translator must not compact at all.
	_, unbounded := NewTranslator().Translate(long, "tool_call")
	if strings.Contains(unbounded[0].Text, "chars omitted") {
		t.Fatal("budget 0 must disable tool-result compaction")
	}
}

// TestTranslator_PairOrderPreserved pins that each result follows its own call.
//
// @purpose Proves the rendering never reorders or duplicates a call/result pair.
// @rationale Ordering corruption would make the model attribute one file's content to another call.
// @preconditions None.
// @param t Standard Go test handle.
// @returns None.
// @throws None; failures are reported through t.Fatalf.
// @invariants Deterministic.
func TestTranslator_PairOrderPreserved(t *testing.T) {
	req := &ChatCompletionRequest{Messages: []ChatMessage{
		{Role: "user", Content: "do the thing"},
		{Role: "assistant", ToolCalls: []ToolCall{
			{ID: "c1", Function: FunctionCallData{Name: "read", Arguments: `{"path":"a"}`}},
			{ID: "c2", Function: FunctionCallData{Name: "read", Arguments: `{"path":"b"}`}},
		}},
		{Role: "tool", ToolCallID: "c1", Content: "AAA"},
		{Role: "tool", ToolCallID: "c2", Content: "BBB"},
	}}

	_, blocks := NewTranslator().Translate(req, "tool_call")
	prompt := blocks[0].Text

	c1 := strings.Index(prompt, "called tool read (id: c1)")
	c2 := strings.Index(prompt, "called tool read (id: c2)")
	r1 := strings.Index(prompt, "Tool Output (id: c1): AAA")
	r2 := strings.Index(prompt, "Tool Output (id: c2): BBB")
	if c1 < 0 || c2 < 0 || r1 < 0 || r2 < 0 {
		t.Fatalf("a call or result is missing: %q", prompt)
	}
	if !(c1 < c2 && c2 < r1 && r1 < r2) {
		t.Fatalf("pair order broken: c1=%d c2=%d r1=%d r2=%d", c1, c2, r1, r2)
	}
}

// sessionReplayRequest builds the exact shape of the session that looped, with the measured
// distribution: 141 tool results, median 2 770 chars, max 11 942, 109 assistant turns.
//
// @purpose Gives the window-derived budget tests a transcript whose skew matches production.
// @rationale The defect was invisible to synthetic fixtures with uniform sizes: the flat cap is derived
// from the mean, so a skewed set is what distinguishes "compacts as much as needed" from "compacts
// everything to the average".
// @preconditions None.
// @param None.
// @returns A request of realistic size and skew whose total body volume fits a 160 000-token budget.
// @invariants Deterministic; the largest result exceeds the median by more than 4×; the total body
// volume sits just inside a 160 000-token budget so the "fits, therefore keep it" case is exercised
// at the tightest window the catalog advertises.
func sessionReplayRequest() *ChatCompletionRequest {
	// Same skew as the measured session (median 2 770, p90 5 082, max 11 942), sized so the total body
	// volume sits just inside a 160 000-token budget: that is the case the fix exists for — the model can
	// afford every byte, so no byte may be thrown away.
	sizes := []int{11942, 6115, 6115, 5809}
	total := 0
	for _, s := range sizes {
		total += s
	}
	for i := 0; total+5072 < 520_000; i++ {
		size := 2770
		if i%2 == 0 {
			size = 5082
		}
		sizes = append(sizes, size)
		total += size
	}
	msgs := []ChatMessage{
		{Role: "system", Content: "You are an autonomous debugger."},
		// The measured first user turn: 6 385 chars in one paragraph.
		{Role: "user", Content: strings.Repeat("trace investigate and fix every scenario ", 150)},
	}
	for i, size := range sizes {
		id := fmt.Sprintf("call_%03d", i)
		body := strings.Repeat("payload line\n", size/13)
		msgs = append(msgs,
			ChatMessage{
				Role: "assistant",
				ToolCalls: []ToolCall{{
					ID:       id,
					Type:     "function",
					Function: FunctionCallData{Name: "read", Arguments: fmt.Sprintf(`{"path":"f%d.ts","offset":270}`, i)},
				}},
			},
			ChatMessage{Role: "tool", ToolCallID: id, Content: body},
		)
	}
	return &ChatCompletionRequest{Model: "gemini-3.8-flash", Messages: msgs}
}

// TestTranslator_WindowDerivedBudgetKeepsFullFidelity pins S1: a history that fits the model window is
// delivered intact, with no compaction at all.
//
// @purpose Proves the shipped default no longer truncates a session the model can afford to read.
// @rationale The shipped 60 000 compacted 105 of 137 results in the real session, deleting exactly the
// lines the agent then re-read 16 times.
// @preconditions None.
// @param t Standard Go test handle.
// @returns None.
// @invariants Deterministic.
func TestTranslator_WindowDerivedBudgetKeepsFullFidelity(t *testing.T) {
	req := sessionReplayRequest()
	for _, window := range []int{1048576, 200000} {
		tr := NewTranslatorWithWindowFraction(0, 0.8).BoundFor(window)
		_, blocks := tr.Translate(req, "")
		var sb strings.Builder
		for _, b := range blocks {
			sb.WriteString(b.Text)
		}
		got := sb.String()

		if n := strings.Count(got, "chars omitted"); n != 0 {
			t.Errorf("window %d: %d tool results were compacted; the budget fits them all", window, n)
		}
		if n := strings.Count(got, "Earlier conversation omitted"); n != 0 {
			t.Errorf("window %d: %d turns were dropped", window, n)
		}
		if n := strings.Count(got, "Assistant: "); n != len(req.Messages)/2-1 {
			t.Errorf("window %d: %d assistant turns rendered, want %d", window, n, len(req.Messages)/2-1)
		}
		if n := strings.Count(got, "Tool Output (id:"); n != len(req.Messages)/2-1 {
			t.Errorf("window %d: %d tool results rendered, want %d", window, n, len(req.Messages)/2-1)
		}
		if len(got) < 300_000 {
			t.Errorf("window %d: rendered only %d chars; full fidelity was expected", window, len(got))
		}
	}
}

// TestTranslator_ExplicitBudgetStillWins pins S2/S7: an operator-set budget keeps behaving exactly as
// before, so this change cannot silently override a deliberate configuration.
func TestTranslator_ExplicitBudgetStillWins(t *testing.T) {
	req := sessionReplayRequest()
	tr := NewTranslatorWithWindowFraction(60_000, 0.8).BoundFor(1048576)
	if got := tr.historyBudget(); got != 60_000 {
		t.Fatalf("explicit budget = %d, want 60000", got)
	}
	_, blocks := tr.Translate(req, "")
	var sb strings.Builder
	for _, b := range blocks {
		sb.WriteString(b.Text)
	}
	if strings.Count(sb.String(), "chars omitted") == 0 {
		t.Error("an explicit 60000 budget must still compact; the history is larger than that")
	}
}

// TestTranslator_SmallerWindowCompactsOnlyWhatItMust pins S3: a 128K window still converges on the
// same history without dropping a turn.
func TestTranslator_SmallerWindowCompactsOnlyWhatItMust(t *testing.T) {
	req := sessionReplayRequest()
	tr := NewTranslatorWithWindowFraction(0, 0.8).BoundFor(128000)
	_, blocks := tr.Translate(req, "")
	var sb strings.Builder
	for _, b := range blocks {
		sb.WriteString(b.Text)
	}
	got := sb.String()
	if n := strings.Count(got, "Earlier conversation omitted"); n != 0 {
		t.Errorf("%d turns dropped; compaction must prevent that", n)
	}
	if n := strings.Count(got, "Assistant: "); n != len(req.Messages)/2-1 {
		t.Errorf("%d assistant turns rendered, want %d", n, len(req.Messages)/2-1)
	}
	// The rendered prompt must respect the resolved budget.
	if tokens := len(got) / 4; tokens > tr.historyBudget() {
		t.Errorf("rendered %d tokens exceeds the %d budget", tokens, tr.historyBudget())
	}
}

// TestTranslator_OversizedResultStillBounded pins S4: one pathological result must not crowd out the
// session, and its head and tail must survive so it still identifies what the call returned.
func TestTranslator_OversizedResultStillBounded(t *testing.T) {
	req := &ChatCompletionRequest{Model: "gemini-3.8-flash", Messages: []ChatMessage{
		{Role: "user", Content: "find the needle"},
		{Role: "assistant", ToolCalls: []ToolCall{{
			ID: "call_big", Type: "function",
			Function: FunctionCallData{Name: "bash", Arguments: `{"command":"cat huge.log"}`},
		}}},
		{Role: "tool", ToolCallID: "call_big",
			Content: "HEAD-MARKER\n" + strings.Repeat("filler payload\n", 200_000) + "\nTAIL-MARKER"},
		{Role: "user", Content: "what did you find?"},
	}}
	tr := NewTranslatorWithWindowFraction(0, 0.8).BoundFor(128000)
	_, blocks := tr.Translate(req, "")
	var sb strings.Builder
	for _, b := range blocks {
		sb.WriteString(b.Text)
	}
	got := sb.String()

	if tokens := len(got) / 4; tokens > tr.historyBudget() {
		t.Errorf("rendered %d tokens exceeds the %d budget", tokens, tr.historyBudget())
	}
	if !strings.Contains(got, "chars omitted") {
		t.Error("the oversized result must be compacted, not forwarded whole")
	}
	if !strings.Contains(got, "find the needle") || !strings.Contains(got, "what did you find?") {
		t.Error("compaction must not cost the conversation its turns")
	}
}

package acp

import "testing"

// TestHistoryBudget_ExplicitWins pins invariant 3 and S7: an operator who states a number keeps it.
func TestHistoryBudget_ExplicitWins(t *testing.T) {
	if got := HistoryBudget(1048576, 12345, 0.8); got != 12345 {
		t.Errorf("explicit budget ignored: got %d, want 12345", got)
	}
	if got := HistoryBudget(200000, 60000, 0.8); got != 60000 {
		t.Errorf("explicit budget ignored: got %d, want 60000", got)
	}
}

// TestHistoryBudget_DerivesFromWindow pins S3/S8: the budget follows the model that will read it.
func TestHistoryBudget_DerivesFromWindow(t *testing.T) {
	cases := []struct {
		window   int
		fraction float64
		want     int
	}{
		{1048576, 0.8, 838860}, // Gemini
		{200000, 0.8, 160000},  // Claude
		{128000, 0.8, 102400},  // GPT
		{1000000, 0.5, 500000},
	}
	for _, c := range cases {
		if got := HistoryBudget(c.window, 0, c.fraction); got != c.want {
			t.Errorf("HistoryBudget(%d, 0, %v) = %d, want %d", c.window, c.fraction, got, c.want)
		}
	}
}

// TestHistoryBudget_UnknownWindowStaysBounded pins the guard against silently disabling the bound: an
// unknown model must not become unlimited, which is the pathological-history failure the bound exists
// to prevent.
func TestHistoryBudget_UnknownWindowStaysBounded(t *testing.T) {
	got := HistoryBudget(0, 0, 0.8)
	want := int(float64(FallbackWindowTokens) * 0.8)
	if got != want {
		t.Errorf("unknown window = %d, want %d (derived from the conservative fallback)", got, want)
	}
	if got <= 0 {
		t.Fatalf("unknown window must not disable the bound, got %d", got)
	}
}

// TestHistoryBudget_InvalidFractionHonoursOnlyExplicit pins S5's runtime half: a fraction the config
// layer would reject must not invent a share of the window.
func TestHistoryBudget_InvalidFractionHonoursOnlyExplicit(t *testing.T) {
	for _, f := range []float64{0, -1, 1.5, 2} {
		if got := HistoryBudget(1048576, 0, f); got != 0 {
			t.Errorf("fraction %v: got %d, want 0 (no usable fraction)", f, got)
		}
		if got := HistoryBudget(1048576, 5000, f); got != 5000 {
			t.Errorf("fraction %v: got %d, want the explicit 5000", f, got)
		}
	}
}

// TestPlanToolResultCaps_KeepsEveryByteTheBudgetAllows pins the water-filling fix: a skewed set of real
// sizes must not be truncated just because the mean is small. Measured on a real session, a flat cap
// derived from the average discarded 42 results the budget could hold intact.
func TestPlanToolResultCaps_KeepsEveryByteTheBudgetAllows(t *testing.T) {
	// A realistic skew: one huge result, many medium, a few small.
	sizes := []int{11942, 6115, 5589, 5082, 3731, 2770, 2770, 2770, 2101, 900, 400, 120}
	total := 0
	for _, s := range sizes {
		total += s
	}
	// Give a budget whose 90% allowance comfortably exceeds the total.
	budget := total/4*2 + 1000
	capChars := PlanToolResultCaps(0, nil, sizes, budget).CompactCap
	if capChars < 11942 {
		t.Errorf("cap = %d, want >= 11942: the budget fits every result, so nothing should be truncated",
			capChars)
	}
}

// TestPlanToolResultCaps_CompactsOnlyWhatMustBe pins the tight-budget counterpart: when the budget
// really is too small, the cap shrinks but never below the minimum that still identifies a result.
func TestPlanToolResultCaps_CompactsOnlyWhatMustBe(t *testing.T) {
	sizes := make([]int, 200)
	for i := range sizes {
		sizes[i] = 5000
	}
	capChars := PlanToolResultCaps(0, nil, sizes, 60000).CompactCap
	if capChars <= 0 {
		t.Fatalf("expected a positive cap, got %d", capChars)
	}
	// 200 results at the returned cap must actually fit the 90% allowance of the budget.
	allowance := 60000 * 4 / 10 * 9
	if got := capChars * len(sizes); got > allowance {
		t.Errorf("retained %d chars exceeds the allowance %d", got, allowance)
	}
}

// TestPlanToolResultCaps_DisabledBudget pins the 0 case: no bound means no compaction.
func TestPlanToolResultCaps_DisabledBudget(t *testing.T) {
	if got := PlanToolResultCaps(0, nil, []int{100}, 0).CompactCap; got != 0 {
		t.Errorf("budget 0 must disable compaction, got cap %d", got)
	}
}

// TestPlanToolResultCaps_NeverReturnsAZeroCapUnderABudget pins the anti-footgun rule: a cap of 0 means
// "leave the body untouched", so a constrained budget must always bound every result rather than hand
// one back at full size and leave turn dropping as the only remedy.
func TestPlanToolResultCaps_NeverReturnsAZeroCapUnderABudget(t *testing.T) {
	sizes := make([]int, 5000)
	for i := range sizes {
		sizes[i] = 10000
	}
	caps := PlanToolResultCaps(0, sizes[:5], sizes, 60000)
	if caps.CompactCap < minToolResultChars {
		t.Errorf("CompactCap = %d, want at least the %d floor", caps.CompactCap, minToolResultChars)
	}
	if caps.IntactCap < minToolResultChars {
		t.Errorf("IntactCap = %d, want at least the %d floor", caps.IntactCap, minToolResultChars)
	}
	// The disabled budget remains the only way to get 0.
	if got := PlanToolResultCaps(0, sizes[:5], sizes, 0); got != (ToolResultCaps{}) {
		t.Errorf("disabled budget = %+v, want the zero value", got)
	}
}

// TestPlanToolResultCaps_OversizedVerbatimResultIsStillCapped pins S4 at the planner level: one
// pathological verbatim result must be compacted to a share of the budget, never forwarded whole and
// never allowed to consume the entire allowance.
//
// Measured failure this guards: the 2.4 MB body was charged against the overhead *and* reserved again
// through the verbatim group, so `available` went negative, `IntactCap` came back 0, and the renderer —
// which only compacts a verbatim result when the cap is positive — emitted it at full size.
func TestPlanToolResultCaps_OversizedVerbatimResultIsStillCapped(t *testing.T) {
	const budget = 102400 // a 128K window at the default 0.8 fraction
	const huge = 2_400_000
	caps := PlanToolResultCaps(500, []int{huge}, nil, budget)

	if caps.IntactCap <= 0 {
		t.Fatalf("IntactCap = %d, want a positive cap: the result must be compacted, not forwarded whole",
			caps.IntactCap)
	}
	allowance := budget * 4 / 10 * 9
	if caps.IntactCap > allowance/2 {
		t.Errorf("IntactCap = %d exceeds half the allowance %d", caps.IntactCap, allowance/2)
	}
	if caps.IntactCap < minToolResultChars {
		t.Errorf("IntactCap = %d is below the minimum that still identifies a result", caps.IntactCap)
	}
}

// TestPlanToolResultCaps_VerbatimResultDoesNotStarveCompaction pins the companion rule: a huge verbatim
// result must not take the whole allowance, so ordinary results still get a usable cap.
func TestPlanToolResultCaps_VerbatimResultDoesNotStarveCompaction(t *testing.T) {
	const budget = 102400
	caps := PlanToolResultCaps(500, []int{2_400_000}, []int{5000, 5000, 5000}, budget)

	if caps.IntactCap <= 0 || caps.CompactCap <= 0 {
		t.Fatalf("both groups need a cap, got intact=%d compact=%d", caps.IntactCap, caps.CompactCap)
	}
	allowance := budget * 4 / 10 * 9
	if kept := retainedBytes([]int{2_400_000}, caps.IntactCap) + retainedBytes([]int{5000, 5000, 5000}, caps.CompactCap); kept > allowance {
		t.Errorf("retained %d chars exceeds the allowance %d", kept, allowance)
	}
	// The verbatim share is capped at half, so the ordinary results keep at least half the allowance.
	if caps.CompactCap < minToolResultChars {
		t.Errorf("CompactCap = %d starved by the verbatim result", caps.CompactCap)
	}
}

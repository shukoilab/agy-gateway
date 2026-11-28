package cli

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"agy-gateway/internal/auth"
	"agy-gateway/internal/config"
)

func setupTestCLI(t *testing.T, inStr string) (*AccountsCLI, *bytes.Buffer, *auth.Manager) {
	cfg := config.DefaultConfig()
	mgr := auth.NewManager(cfg, nil)

	acc1 := auth.Account{
		ID:       "acc_test1",
		Email:    "alpha@gmail.com",
		Alias:    "primary-alpha",
		Tier:     "payg",
		Status:   auth.StatusHealthy,
		Enabled:  true,
		LastUsed: time.Now(),
	}
	acc2 := auth.Account{
		ID:       "acc_test2",
		Email:    "beta@gmail.com",
		Alias:    "backup-beta",
		Tier:     "free",
		Status:   auth.StatusCooldown5h,
		Enabled:  true,
		LastUsed: time.Now(),
	}

	mgr.SetAccountsForTest([]auth.Account{acc1, acc2})

	in := strings.NewReader(inStr)
	out := &bytes.Buffer{}
	cli := NewAccountsCLI(cfg, mgr, nil, in, out)
	return cli, out, mgr
}

func TestAccountsCLI_ListTable(t *testing.T) {
	cli, out, _ := setupTestCLI(t, "")

	err := cli.Run(context.Background(), []string{"list"})
	if err != nil {
		t.Fatalf("unexpected error running list: %v", err)
	}

	result := out.String()
	if !strings.Contains(result, "acc_test1") || !strings.Contains(result, "primary-alpha") {
		t.Errorf("expected acc_test1 in list output, got:\n%s", result)
	}
	if !strings.Contains(result, "acc_test2") || !strings.Contains(result, "COOLDOWN_5H") {
		t.Errorf("expected acc_test2 in list output, got:\n%s", result)
	}
}

func TestAccountsCLI_ListJSON(t *testing.T) {
	cli, out, _ := setupTestCLI(t, "")

	err := cli.Run(context.Background(), []string{"list", "-json"})
	if err != nil {
		t.Fatalf("unexpected error running list -json: %v", err)
	}

	result := out.String()
	if !strings.Contains(result, `"id": "acc_test1"`) {
		t.Errorf("expected JSON output containing acc_test1, got:\n%s", result)
	}
}

func TestAccountsCLI_Help(t *testing.T) {
	cli, out, _ := setupTestCLI(t, "")

	err := cli.Run(context.Background(), []string{"help"})
	if err != nil {
		t.Fatalf("unexpected error on help: %v", err)
	}

	if !strings.Contains(out.String(), "Account Management CLI") {
		t.Errorf("expected help output, got:\n%s", out.String())
	}
}

func TestAccountsCLI_SubcommandDispatch(t *testing.T) {
	cli, _, _ := setupTestCLI(t, "")

	// Invalid command returns error
	err := cli.Run(context.Background(), []string{"invalid_command"})
	if err == nil {
		t.Errorf("expected error for invalid command, got nil")
	}

	// Missing args for switch returns error
	err = cli.Run(context.Background(), []string{"switch"})
	if err == nil {
		t.Errorf("expected error for switch without args, got nil")
	}

	// Missing args for alias returns error
	err = cli.Run(context.Background(), []string{"alias"})
	if err == nil {
		t.Errorf("expected error for alias without args, got nil")
	}
}

func TestAccountsCLI_InteractiveExit(t *testing.T) {
	// Provide input "0\n" to select Exit
	cli, out, _ := setupTestCLI(t, "0\n")

	err := cli.RunInteractive(context.Background())
	if err != nil {
		t.Fatalf("unexpected error on interactive exit: %v", err)
	}

	if !strings.Contains(out.String(), "Exiting account manager") {
		t.Errorf("expected clean exit message, got:\n%s", out.String())
	}
}

// planPayload is the `agy-auth list --json` shape the vault really emits for a paid account.
const planPayload = `{"data":{"accounts":[
 {"id":"acc_test1","plan":"Pro","email":"alpha@gmail.com"},
 {"id":"acc_test2","plan":"Pro","email":"beta@gmail.com"}
]}}`

// usagePayload gives both provider families four buckets, which is what the live vault reports.
func usagePayload() map[string]auth.AccountUsage {
	groups := []auth.AgyUsageGroup{
		{Name: "Gemini Models", Buckets: []auth.AgyUsageBucket{
			{ID: "gemini-weekly", Window: "weekly", RemainingFraction: 0.862},
			{ID: "gemini-5h", Window: "5h", RemainingFraction: 1.0},
		}},
		{Name: "Claude and GPT models", Buckets: []auth.AgyUsageBucket{
			{ID: "3p-weekly", Window: "weekly", RemainingFraction: 0.073},
			{ID: "3p-5h", Window: "5h", RemainingFraction: 1.0},
		}},
	}
	return map[string]auth.AccountUsage{
		"acc_test1": {AccountID: "acc_test1", Groups: groups},
		"acc_test2": {AccountID: "acc_test2", Groups: groups},
	}
}

// TestAccountsCLI_ListShowsPlanLabelFromVault pins S1: a standalone CLI process must print the plan
// the vault states, not `Unknown`, without requiring an add/switch first.
func TestAccountsCLI_ListShowsPlanLabelFromVault(t *testing.T) {
	cli, out, mgr := setupTestCLI(t, "")
	mgr.SetAgyAuthForTest(func(_ context.Context, args []string) ([]byte, error) {
		if len(args) >= 2 && args[0] == "list" && args[1] == "--json" {
			return []byte(planPayload), nil
		}
		return nil, nil
	})
	mgr.SetFetchUsageForTest(func(context.Context) (map[string]auth.AccountUsage, error) {
		return usagePayload(), nil
	})

	if err := cli.Run(context.Background(), []string{"list"}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	got := out.String()
	if strings.Contains(got, "Unknown") {
		t.Errorf("TIER still renders Unknown, got:\n%s", got)
	}
	if !strings.Contains(got, "Pro") {
		t.Errorf("expected the vault's Pro label, got:\n%s", got)
	}
}

// TestAccountsCLI_ListKeepsFamiliesApart pins S2/S6: each family's windows must land in their own
// columns. The live defect printed the third-party weekly (7.3%) where the Gemini weekly (86.2%) was.
func TestAccountsCLI_ListKeepsFamiliesApart(t *testing.T) {
	cli, out, mgr := setupTestCLI(t, "")
	mgr.SetAgyAuthForTest(func(context.Context, []string) ([]byte, error) { return []byte(planPayload), nil })
	mgr.SetFetchUsageForTest(func(context.Context) (map[string]auth.AccountUsage, error) {
		return usagePayload(), nil
	})

	if err := cli.Run(context.Background(), []string{"list"}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	lines := strings.Split(out.String(), "\n")
	var row string
	for _, ln := range lines {
		if strings.Contains(ln, "acc_test1") {
			row = ln
			break
		}
	}
	if row == "" {
		t.Fatalf("acc_test1 row missing from:\n%s", out.String())
	}
	fields := strings.Fields(row)
	// NO ID ALIAS EMAIL TIER STATUS GEMINI-5H GEMINI-WK 3P-5H 3P-WK COOLDOWN
	if len(fields) < 11 {
		t.Fatalf("expected 11 columns, got %d: %q", len(fields), row)
	}
	if fields[6] != "100.0%" || fields[7] != "86.2%" {
		t.Errorf("gemini columns wrong: 5h=%q wk=%q (want 100.0%%/86.2%%)", fields[6], fields[7])
	}
	if fields[8] != "100.0%" || fields[9] != "7.3%" {
		t.Errorf("third-party columns wrong: 5h=%q wk=%q (want 100.0%%/7.3%%)", fields[8], fields[9])
	}
}

// TestAccountsCLI_ListUnknownPlanForOnlyThatAccount pins S3: a missing plan is per-account, and the
// reader must not invent a value nor smear one account's label onto another.
func TestAccountsCLI_ListUnknownPlanForOnlyThatAccount(t *testing.T) {
	cli, out, mgr := setupTestCLI(t, "")
	mgr.SetAgyAuthForTest(func(context.Context, []string) ([]byte, error) {
		return []byte(`{"data":{"accounts":[{"id":"acc_test1","plan":"Pro"},{"id":"acc_test2"}]}}`), nil
	})
	mgr.SetFetchUsageForTest(func(context.Context) (map[string]auth.AccountUsage, error) {
		return usagePayload(), nil
	})

	if err := cli.Run(context.Background(), []string{"list"}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	for _, ln := range strings.Split(out.String(), "\n") {
		if strings.Contains(ln, "acc_test1") && !strings.Contains(ln, "Pro") {
			t.Errorf("acc_test1 should be Pro: %q", ln)
		}
		if strings.Contains(ln, "acc_test2") && !strings.Contains(ln, "Unknown") {
			t.Errorf("acc_test2 has no stated plan and must render Unknown: %q", ln)
		}
	}
}

// TestAccountsCLI_ListSurvivesPlanReadFailure pins S4: a broken vault read must not abort a table
// that is still truthful about everything else.
func TestAccountsCLI_ListSurvivesPlanReadFailure(t *testing.T) {
	cli, out, mgr := setupTestCLI(t, "")
	mgr.SetAgyAuthForTest(func(context.Context, []string) ([]byte, error) {
		return nil, errors.New("agy-auth exploded")
	})
	mgr.SetFetchUsageForTest(func(context.Context) (map[string]auth.AccountUsage, error) {
		return usagePayload(), nil
	})

	if err := cli.Run(context.Background(), []string{"list"}); err != nil {
		t.Fatalf("list must not fail when only the plan read failed: %v", err)
	}
	got := out.String()
	if !strings.Contains(got, "acc_test1") || !strings.Contains(got, "Unknown") {
		t.Errorf("expected rows with Unknown plan, got:\n%s", got)
	}
}

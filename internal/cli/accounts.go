// Package cli provides interactive terminal and non-interactive command-line interfaces
// for managing Google Antigravity credential accounts, OAuth onboarding, and live quotas.
package cli

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"strings"
	"text/tabwriter"
	"time"

	"agy-gateway/internal/auth"
	"agy-gateway/internal/config"
	"agy-gateway/internal/pool"
)

// AccountsCLI coordinates account CRUD operations and terminal user interactions.
type AccountsCLI struct {
	cfg *config.Config
	mgr *auth.Manager
	oom *auth.OAuthOnboardingManager
	out io.Writer
	in  io.Reader
}

// NewAccountsCLI initializes an AccountsCLI instance.
//
// @purpose Creates a fully wired account CLI controller.
// @rationale Supports dependency injection for terminal I/O streams during testing.
// @preconditions cfg and mgr must not be nil.
// - @param: cfg Gateway configuration.
// - @param: mgr Account manager.
// - @param: oom Optional OAuth onboarding manager (can be nil, initialized lazily).
// - @param: in Standard input stream.
// - @param: out Standard output stream.
// @returns A ready-to-use AccountsCLI instance.
// @throws Never panics.
// @invariants Safe for sequential CLI executions.
func NewAccountsCLI(cfg *config.Config, mgr *auth.Manager, oom *auth.OAuthOnboardingManager, in io.Reader, out io.Writer) *AccountsCLI {
	if in == nil {
		in = os.Stdin
	}
	if out == nil {
		out = os.Stdout
	}
	if oom == nil && cfg != nil && mgr != nil {
		oom = auth.NewOAuthOnboardingManager(cfg, mgr, nil)
	}
	return &AccountsCLI{
		cfg: cfg,
		mgr: mgr,
		oom: oom,
		in:  in,
		out: out,
	}
}

// PrintUsage outputs formatted command help instructions.
func (c *AccountsCLI) PrintUsage() {
	fmt.Fprintln(c.out, `Google Antigravity Gateway — Account Management CLI

Usage:
  agy-accounts [command] [flags]
  agy-gateway accounts [command] [flags]

Commands:
  (no command)      Launch interactive TUI menu
  interactive, -i   Launch interactive TUI menu explicitly
  list              List all accounts with health status and live quota
  add, login        Add a new account via Google OAuth
  switch <query>    Switch the active primary account in the vault
  rotate            Force credential rotation to the next healthy account
  alias set <q> <a> Assign a friendly nickname alias to an account
  alias clear <q>   Remove an assigned alias from an account
  remove <query>    Permanently delete an account from the vault
  clean [--dry-run] [--workspace]
                    Purge expired OAuth cache, orphan worker homes, and optionally
                    the shared workspace contents
  status            Display raw agy-auth vault diagnostics
  help              Display this help message

Flags:
  -config <path>    Path to config.yaml (default: /etc/agy-gateway/config.yaml or config.yaml)
  -json             Output command results in JSON format
  -yes, -y          Skip interactive confirmation for destructive operations
  -alias <name>     Specify alias when adding a new account via 'add'
  -dry-run          Preview vault cleaning without modifying files`)
}

// Run parses arguments and executes the designated subcommand or interactive menu.
//
// @purpose Dispatches CLI commands or initiates the interactive menu loop.
// @rationale Provides a unified CLI entry point for both interactive and scripted workflows.
// @preconditions ctx must be valid.
// - @param: ctx Execution context.
// - @param: args Command-line arguments slice (excluding binary name).
// @returns Nil on success or a typed execution error.
// @throws Propagates operational errors from subcommands.
// @invariants Deterministic routing based on subcommand tokens.
func (c *AccountsCLI) Run(ctx context.Context, args []string) error {
	if len(args) == 0 {
		return c.RunInteractive(ctx)
	}

	cmd := strings.ToLower(args[0])
	subArgs := args[1:]

	switch cmd {
	case "interactive", "-i", "--interactive":
		return c.RunInteractive(ctx)

	case "list", "ls":
		fs := flag.NewFlagSet("list", flag.ContinueOnError)
		fs.SetOutput(c.out)
		asJSON := fs.Bool("json", false, "Output as JSON")
		if err := fs.Parse(subArgs); err != nil {
			return err
		}
		return c.List(ctx, *asJSON)

	case "add", "login":
		fs := flag.NewFlagSet("add", flag.ContinueOnError)
		fs.SetOutput(c.out)
		alias := fs.String("alias", "", "Friendly alias name")
		if err := fs.Parse(subArgs); err != nil {
			return err
		}
		return c.Add(ctx, *alias)

	case "switch":
		if len(subArgs) == 0 {
			return errors.New("switch requires an account query (ID, email, or alias)")
		}
		return c.Switch(ctx, subArgs[0])

	case "rotate":
		return c.Rotate(ctx)

	case "alias":
		if len(subArgs) == 0 {
			return errors.New("alias requires an action: 'set <query> <alias>' or 'clear <query>'")
		}
		action := strings.ToLower(subArgs[0])
		if action == "set" {
			if len(subArgs) < 3 {
				return errors.New("usage: alias set <query> <alias>")
			}
			return c.SetAlias(ctx, subArgs[1], subArgs[2])
		} else if action == "clear" {
			if len(subArgs) < 2 {
				return errors.New("usage: alias clear <query>")
			}
			return c.ClearAlias(ctx, subArgs[1])
		}
		return fmt.Errorf("unknown alias action %q; use 'set' or 'clear'", action)

	case "remove", "rm", "delete":
		if len(subArgs) == 0 {
			return errors.New("remove requires an account query (ID, email, or alias)")
		}
		return c.Remove(ctx, subArgs[0])

	case "clean":
		fs := flag.NewFlagSet("clean", flag.ContinueOnError)
		fs.SetOutput(c.out)
		dryRun := fs.Bool("dry-run", false, "Preview cleanup without deleting files")
		workspace := fs.Bool("workspace", false, "Also purge the shared workspace contents (.git is kept)")
		if err := fs.Parse(subArgs); err != nil {
			return err
		}
		return c.Clean(ctx, *dryRun, *workspace)

	case "status":
		fs := flag.NewFlagSet("status", flag.ContinueOnError)
		fs.SetOutput(c.out)
		asJSON := fs.Bool("json", false, "Output as JSON")
		if err := fs.Parse(subArgs); err != nil {
			return err
		}
		return c.Status(ctx, *asJSON)

	case "help", "--help", "-h":
		c.PrintUsage()
		return nil

	default:
		c.PrintUsage()
		return fmt.Errorf("unknown command %q", cmd)
	}
}

// List queries and displays all stored accounts and their live quotas.
func (c *AccountsCLI) List(ctx context.Context, asJSON bool) error {
	// A standalone `agy-accounts` process never ran the daemon boot sequence, so the plan cache was
	// empty and every row rendered `TIER Unknown` while the vault said `Pro`. EnsurePlans reads it
	// once per process; a failure must not abort the table, which is still useful from the cheap sync.
	if err := c.mgr.EnsurePlans(ctx); err != nil {
		fmt.Fprintf(c.out, "warning: could not read account plans: %v\n", err)
	}

	quotaResp, err := c.mgr.GetQuota(ctx, "")
	if err != nil {
		return fmt.Errorf("failed to fetch accounts and quotas: %w", err)
	}

	if asJSON {
		encoder := json.NewEncoder(c.out)
		encoder.SetIndent("", "  ")
		return encoder.Encode(quotaResp)
	}

	if len(quotaResp.Accounts) == 0 {
		fmt.Fprintln(c.out, "No accounts currently stored in vault. Use 'add' to onboard an account.")
		return nil
	}

	// Two provider families each have their own 5-hour and weekly window, so a single
	// "5H QUOTA"/"WEEKLY" pair silently showed whichever group was rendered last. Measured on the
	// live vault: `acct_d25bd49fd8` printed `7.3%` weekly while its Gemini weekly was 86.2% — a
	// healthy account read as nearly exhausted. Each family now gets its own pair of columns.
	rows := make([]accountRow, 0, len(quotaResp.Accounts))
	extraFamily := false
	for _, acc := range quotaResp.Accounts {
		row := newAccountRow(acc)
		if row.other[0] != "-" || row.other[1] != "-" {
			extraFamily = true
		}
		rows = append(rows, row)
	}

	w := tabwriter.NewWriter(c.out, 0, 0, 2, ' ', 0)
	header := "NO\tID\tALIAS\tEMAIL\tTIER\tSTATUS\tGEMINI 5H\tGEMINI WK\t3P 5H\t3P WK"
	rule := "--\t--\t-----\t-----\t----\t------\t---------\t---------\t-----\t-----"
	if extraFamily {
		header += "\tOTHER 5H\tOTHER WK"
		rule += "\t--------\t--------"
	}
	fmt.Fprintln(w, header+"\tCOOLDOWN")
	fmt.Fprintln(w, rule+"\t--------")

	for i, row := range rows {
		cooldown := "-"
		if row.cooldown != nil && !row.cooldown.IsZero() {
			rem := time.Until(*row.cooldown).Round(time.Second)
			if rem > 0 {
				cooldown = rem.String()
			}
		}

		fmt.Fprintf(w, "%d\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s",
			i+1,
			row.id,
			row.alias,
			row.email,
			row.plan,
			row.status,
			row.gemini[0], row.gemini[1], row.thirdParty[0], row.thirdParty[1],
		)
		if extraFamily {
			fmt.Fprintf(w, "\t%s\t%s", row.other[0], row.other[1])
		}
		fmt.Fprintln(w, "\t"+cooldown)
	}

	return w.Flush()
}

// accountRow is one rendered table line: identity fields plus quota cells split by family.
type accountRow struct {
	id, alias, email, plan, status string
	gemini, thirdParty, other      [2]string // [5h, weekly], "-" when that family has no bucket
	cooldown                       *time.Time
}

// newAccountRow projects one account into display cells without losing a family.
//
// @purpose Gives the table one row per account with every family's windows kept apart.
// @rationale The previous loop assigned both windows into single shared variables, so each group
// overwrote the previous one and the operator saw an arbitrary family under an account-wide header.
// Families are derived from bucket ids via `auth.QuotaFamilyOfBucket`, the same vocabulary
// eligibility uses, so a renamed display group cannot change attribution.
// @preconditions acc comes from GetQuota.
// @param acc Account quota view.
// @returns A row; missing windows render "-".
// @throws None.
// @invariants O(groups × buckets); never mutates the account. A bucket whose family cannot be
// attributed goes to `other` rather than being forced into a known family's column.
func newAccountRow(acc auth.AccountQuotaInfo) accountRow {
	row := accountRow{
		id:         acc.ID,
		alias:      acc.Alias,
		email:      acc.Email,
		plan:       acc.Plan,
		status:     string(acc.Status),
		cooldown:   acc.CooldownUntil,
		gemini:     [2]string{"-", "-"},
		thirdParty: [2]string{"-", "-"},
		other:      [2]string{"-", "-"},
	}
	if row.alias == "" {
		row.alias = "-"
	}

	for _, grp := range acc.Groups {
		for _, b := range grp.Buckets {
			var cells *[2]string
			switch auth.QuotaFamilyOfBucket(b.ID) {
			case auth.QuotaFamilyGemini:
				cells = &row.gemini
			case auth.QuotaFamilyThirdParty:
				cells = &row.thirdParty
			default:
				cells = &row.other
			}
			switch b.Window {
			case "5h":
				cells[0] = fmt.Sprintf("%.1f%%", b.RemainingPct)
			case "weekly":
				cells[1] = fmt.Sprintf("%.1f%%", b.RemainingPct)
			}
		}
	}
	return row
}

// EnsurePlans is called by List so a standalone CLI process reports real plan labels.

// Switch changes the active credential account.
//
// @purpose Changes which account `agy-auth` reports as active.
// @rationale The workers authenticate with their own materialised credentials, so they are unaffected by
// a vault switch; only the daemon can rebind them, which is what the admin API does. The message says so
// instead of implying traffic moved.
// @preconditions The vault holds an account matching query.
// @param ctx Cancellation root.
// @param query Account id, alias, email, or unique prefix.
// @returns An error when the vault refuses the switch.
// @throws The wrapped vault error.
// @invariants One subprocess.
func (c *AccountsCLI) Switch(ctx context.Context, query string) error {
	activeID, err := c.mgr.SwitchAccount(ctx, query)
	if err != nil {
		return fmt.Errorf("switch account failed: %w", err)
	}
	display := query
	if activeID != "" {
		display = activeID
	}
	fmt.Fprintf(c.out, "Vault active account is now %s.\n", display)
	fmt.Fprintln(c.out, "Running workers keep their current binding; use the admin rotate/switch endpoint or restart the daemon to move traffic.")
	return nil
}

// Rotate triggers account rotation to the next eligible healthy account in the vault.
func (c *AccountsCLI) Rotate(ctx context.Context) error {
	if err := c.mgr.RotateAccount(ctx); err != nil {
		return fmt.Errorf("rotate account failed: %w", err)
	}
	fmt.Fprintln(c.out, "Vault active account rotated.")
	fmt.Fprintln(c.out, "Running workers keep their current binding; use the admin rotate endpoint or restart the daemon to move traffic.")
	return nil
}

// SetAlias assigns a friendly nickname to an account.
func (c *AccountsCLI) SetAlias(ctx context.Context, query, alias string) error {
	if err := c.mgr.SetAlias(ctx, query, alias); err != nil {
		return fmt.Errorf("set alias failed: %w", err)
	}
	fmt.Fprintf(c.out, "Successfully set alias %q for account %q\n", alias, query)
	return nil
}

// ClearAlias removes a friendly nickname from an account.
func (c *AccountsCLI) ClearAlias(ctx context.Context, query string) error {
	if err := c.mgr.ClearAlias(ctx, query); err != nil {
		return fmt.Errorf("clear alias failed: %w", err)
	}
	fmt.Fprintf(c.out, "Successfully cleared alias for account %q\n", query)
	return nil
}

// Remove deletes an account from the vault.
func (c *AccountsCLI) Remove(ctx context.Context, query string) error {
	if err := c.mgr.RemoveAccount(ctx, query); err != nil {
		return fmt.Errorf("remove account failed: %w", err)
	}
	fmt.Fprintf(c.out, "Successfully removed account %q from vault.\n", query)
	return nil
}

// Status outputs the raw agy-auth status diagnostics.
func (c *AccountsCLI) Status(ctx context.Context, asJSON bool) error {
	out, err := c.mgr.Status(ctx)
	if err != nil {
		return fmt.Errorf("status query failed: %w", err)
	}

	if asJSON {
		var pretty bytes.Buffer
		if jsonErr := json.Indent(&pretty, out, "", "  "); jsonErr == nil {
			fmt.Fprintln(c.out, pretty.String())
			return nil
		}
	}
	fmt.Fprintln(c.out, string(out))
	return nil
}

// Clean purges vault caches, orphan worker homes, and (on request) the shared workspace.
//
// @purpose Performs every cleanup action the gateway can perform, in one previewable command.
// @rationale Account deletion and worker-count reductions can leave homes behind, and nothing on the
// request path is allowed to delete workspace files any more — so the operator needs one command that
// shows exactly what it will remove. `--dry-run` prints the same plan without deleting.
// @preconditions mgr is non-nil.
// @param ctx Execution context for the agy-auth subprocess.
// @param dryRun When true, every step reports without deleting.
// @param workspace When true, also purge the shared workspace contents (`.git` is kept).
// @returns Nil on success, or the first error encountered.
// @throws Propagates agy-auth failures and purge failures.
// @invariants Vault cleanup always runs first so its output is never lost to a later failure.
func (c *AccountsCLI) Clean(ctx context.Context, dryRun bool, workspace bool) error {
	out, err := c.mgr.Clean(ctx, dryRun)
	if err != nil {
		return fmt.Errorf("clean failed: %w", err)
	}
	if len(out) > 0 {
		fmt.Fprintln(c.out, strings.TrimRight(string(out), "\n"))
	}

	orphans, reapErr := pool.ReapOrphanWorkerHomes(c.cfg, dryRun)
	switch {
	case len(orphans) > 0 && dryRun:
		fmt.Fprintf(c.out, "Orphan worker homes that would be removed: %s\n", orphanSummary(orphans))
	case len(orphans) > 0 && reapErr != nil:
		fmt.Fprintf(c.out, "Orphan worker homes NOT removed: %s\n", orphanSummary(orphans))
	case len(orphans) > 0:
		fmt.Fprintf(c.out, "Removed orphan worker homes: %s\n", orphanSummary(orphans))
	default:
		fmt.Fprintln(c.out, "Orphan worker homes: none")
	}
	if reapErr != nil {
		return reapErr
	}

	if !workspace {
		fmt.Fprintln(c.out, "Shared workspace: untouched (pass --workspace to purge its contents)")
		return nil
	}
	removed, purgeErr := pool.PurgeSharedWorkspace(c.cfg, dryRun)
	if purgeErr != nil {
		return purgeErr
	}
	verb := "Removed"
	if dryRun {
		verb = "Would remove"
	}
	if len(removed) == 0 {
		fmt.Fprintln(c.out, "Shared workspace: already empty")
		return nil
	}
	fmt.Fprintf(c.out, "%s %d workspace entr%s: %s\n", verb, len(removed),
		pluralY(len(removed)), strings.Join(removed, ", "))
	return nil
}

// orphanSummary renders orphan worker homes as `w3, w5` plus their count.
//
// @purpose Keeps the clean output readable when many surplus homes accumulated.
// @rationale Operators recognise worker homes by their `wN` name, not by an absolute path.
// @preconditions None.
// @param orphans Orphan list from the pool package.
// @returns A comma-separated summary naming each home by index.
// @throws None.
// @invariants O(n); deterministic because the pool returns a sorted slice.
func orphanSummary(orphans []pool.OrphanWorkerHome) string {
	names := make([]string, 0, len(orphans))
	for _, o := range orphans {
		names = append(names, fmt.Sprintf("w%d", o.Index))
	}
	return strings.Join(names, ", ")
}

// pluralY returns "y" for a count of one and "ies" otherwise.
//
// @purpose Avoids "1 entries" in operator-facing output.
// @rationale Minor copy correctness; keeps the command's output trustworthy.
// @preconditions None.
// @param n Count being described.
// @returns The plural suffix.
// @throws None.
// @invariants O(1).
func pluralY(n int) string {
	if n == 1 {
		return "y"
	}
	return "ies"
}

// Add initiates an interactive or headless OAuth login onboarding flow.
func (c *AccountsCLI) Add(ctx context.Context, alias string) error {
	return c.runAddWizard(ctx, nil, alias)
}

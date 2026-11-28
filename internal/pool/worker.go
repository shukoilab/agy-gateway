// Package pool manages a resident pool of agy acp YOLO workers with 1:1 channel leases,
// transparent failover, and proactive process recycling.
package pool

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"time"

	"agy-gateway/internal/acp"
	"agy-gateway/internal/auth"
	"agy-gateway/internal/config"
)

// Worker represents a warm, isolated agy acp process instance.
type Worker struct {
	ID      int
	HomeDir string
	TmpDir  string
	Cwd     string
	// account holds the *auth.Account this worker authenticates as.
	//
	// @purpose Makes the worker's account binding safe to read while another goroutine rebinds it.
	// @rationale Lease-time reconciliation writes the binding (pool.go) while failover and account
	// sharing read it (failover.go, accountsInUse), so a plain pointer is a data race. Access is
	// confined to GetAccount/SetAccount; never read the field directly.
	// @invariants nil until the first binding; replaced wholesale, never mutated in place.
	account atomic.Pointer[auth.Account]

	// mu guards the transport/process/capability bundle and the two timestamps.
	//
	// @purpose Makes worker recycling and shutdown safe against concurrent readers.
	// @rationale Start installs a new process+transport, Close reads them to terminate, Acquire checks
	// liveness before leasing, and every turn calls through the transport. Nothing serialised those: a
	// recycle goroutine (pool.Release) or rebind could install a transport while the lease path or a turn
	// read it, which the race detector caught as a write in Start against a read in Close. Locking the
	// bundle means a reader either sees the previous pair or the new one, never a torn one.
	// @invariants Acquire the lock for the shortest possible span: never hold it across a subprocess
	// call, a lease, or a turn.
	mu           sync.RWMutex
	process      *acp.Process
	transport    *acp.Transport
	capabilities acp.AgentCapabilities
	createdAt    time.Time
	lastActive   time.Time

	TaintedForRecycle atomic.Bool
	RequestCount      atomic.Int64

	cfg    *config.Config
	logger *slog.Logger

	// StartFn optionally overrides subprocess spawning for testing or custom process isolation.
	StartFn func(ctx context.Context) error
}

// NewWorker initializes a worker struct with isolated filesystem paths.
func NewWorker(id int, homeDir, tmpDir, cwd string, account *auth.Account, cfg *config.Config, logger *slog.Logger) *Worker {
	if logger == nil {
		logger = slog.Default()
	}
	now := time.Now()
	w := &Worker{
		ID:         id,
		HomeDir:    homeDir,
		TmpDir:     tmpDir,
		Cwd:        cwd,
		createdAt:  now,
		lastActive: now,
		cfg:        cfg,
		logger:     logger.With("workerID", id),
	}
	w.account.Store(account)
	return w
}

// GetAccount returns the account this worker currently authenticates as, or nil.
//
// @purpose Gives every reader one synchronised accessor for the worker's account binding.
// @rationale The binding is written by lease-time rotation and failover while other goroutines read
// it; a single accessor is what makes that safe without a mutex on the hot path.
// @preconditions None.
// @param None.
// @returns *auth.Account, or nil when no account is bound yet.
// @throws None.
// @invariants O(1); lock-free.
func (w *Worker) GetAccount() *auth.Account {
	return w.account.Load()
}

// SetAccount replaces the account this worker authenticates as.
//
// @purpose Publishes a new binding after the credential has been installed on disk.
// @rationale Callers install the credential first and publish second, so a concurrent reader never
// observes a binding whose credential is not yet on disk.
// @preconditions The credential for acc has been materialised into this worker's HOME.
// @param acc Account to publish; nil clears the binding.
// @returns None.
// @throws None.
// @invariants O(1); lock-free; safe for concurrent use.
func (w *Worker) SetAccount(acc *auth.Account) {
	w.account.Store(acc)
}

// Start launches the agy acp subprocess and completes the initialize handshake.
func (w *Worker) Start(ctx context.Context) error {
	if w.StartFn != nil {
		return w.StartFn(ctx)
	}

	args := acp.SpawnArgs()

	env := append(os.Environ(),
		fmt.Sprintf("HOME=%s", w.HomeDir),
		fmt.Sprintf("XDG_CONFIG_HOME=%s", filepath.Join(w.HomeDir, ".config")),
		fmt.Sprintf("XDG_CACHE_HOME=%s", filepath.Join(w.TmpDir, "cache")),
		fmt.Sprintf("TMPDIR=%s", w.TmpDir),
		"DBUS_SESSION_BUS_ADDRESS=",
		"AGY_AUTH_NO_UPDATE_CHECK=1",
	)
	if proxyEnvs := w.cfg.Proxy.EnvSlice(); len(proxyEnvs) > 0 {
		env = append(env, proxyEnvs...)
	}

	proc, err := acp.SpawnProcess(context.Background(), w.cfg.Binaries.AgyPath, args, env, w.Cwd, w.logger)
	if err != nil {
		return fmt.Errorf("failed to spawn agy acp: %w", err)
	}

	transport := acp.NewTransport(proc.Stdin(), proc.Stdout(), w.cfg.Pool.MaxScannerBufferBytes, w.logger)

	w.SetRuntime(proc, transport)
	// Install the fs/terminal handlers whenever either capability is advertised. Advertising without
	// a handler makes the agent's read_file/write_file/run_command requests go unanswered, which
	// stalls the turn until the idle watchdog cancels it.
	if w.cfg.Capabilities.FS || w.cfg.Capabilities.Terminal {
		transport.SetHandlers(acp.NewClientHandlers(0, 0, 0))
	}

	// Perform initialize handshake as a pure AI gateway client. The payload mirrors the reference
	// client (docs/acp-conformance.md §3): a real client fingerprint plus the full capability
	// block. Both come from configuration so an operator can select the gateway profile or the
	// sandbox profile without a rebuild, and so no literal lives at the call site.
	initCtx, cancel := context.WithTimeout(ctx, w.cfg.Pool.HandshakeTimeout)
	defer cancel()

	initParams := acp.BuildInitializeParams(
		acp.ClientIdentity{
			Name:    w.cfg.Identity.Name,
			Title:   w.cfg.Identity.Title,
			Version: w.cfg.Identity.Version,
		},
		acp.ClientCapabilities{
			FS:              w.cfg.Capabilities.FS,
			Terminal:        w.cfg.Capabilities.Terminal,
			Elicitation:     w.cfg.Capabilities.Elicitation,
			SessionMetadata: w.cfg.Capabilities.SessionMetadata,
		},
	)

	var initResult map[string]any
	if err := transport.Call(initCtx, "initialize", initParams, &initResult); err != nil {
		w.Close()
		return fmt.Errorf("acp initialize failed: %w", err)
	}
	caps := acp.ParseAgentCapabilities(initResult)
	w.SetCapabilities(caps)

	// Reject an agent that negotiated a protocol generation we do not speak. Running on an
	// unknown protocol silently corrupts every downstream field mapping, so it is fatal here
	// and the caller recycles the worker.
	if v := caps.ProtocolVersion; v != 0 && v != acp.SupportedProtocolVersion {
		w.Close()
		return fmt.Errorf("unsupported acp protocol version %d (gateway speaks %d)", v, acp.SupportedProtocolVersion)
	}
	w.logger.Info("warm worker process started successfully",
		"pid", proc.PID(),
		"protocolVersion", caps.ProtocolVersion,
		"capAddDirs", caps.SupportsAdditionalDirs,
		"capClose", caps.SupportsSessionClose,
	)
	return nil
}

// PurgeAccountCaches removes the agent caches that belong to the account this worker HOME held.
//
// @purpose Gives the next account a clean agent cache when a worker is rebound, without touching the
// workspace (which must persist) or the credential (which is being replaced).
// @rationale These paths are per-account, not per-workspace: `conversations/` holds the agent's own
// session databases, `brain/` its scratch artifacts, and `conversation_summaries.db*` plus
// `annotations/` live beside them. Leaving them means the new account inherits the previous account's
// conversation state, which is both a privacy problem and a source of stale-context confusion.
// @preconditions None; missing directories are a no-op.
// @param None.
// @returns True when at least one entry was removed; failures are logged.
// @throws None.
// @invariants O(entries in four directories); never deletes the token file or anything in Cwd.
func (w *Worker) PurgeAccountCaches() bool {
	if w.HomeDir == "" {
		return false
	}
	removed := false
	cliDir := filepath.Join(w.HomeDir, ".gemini", "antigravity-cli")
	for _, sub := range []string{"conversations", "brain", "annotations"} {
		dir := filepath.Join(cliDir, sub)
		entries, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		for _, entry := range entries {
			if err := os.RemoveAll(filepath.Join(dir, entry.Name())); err != nil {
				w.logger.Warn("failed to purge account cache entry", "dir", sub, "entry", entry.Name(), "err", err)
				continue
			}
			removed = true
		}
	}
	// SQLite databases and their WAL/SHM companions live directly under the CLI directory.
	for _, name := range []string{"conversation_summaries.db", "conversation_summaries.db-wal", "conversation_summaries.db-shm"} {
		if err := os.Remove(filepath.Join(cliDir, name)); err == nil {
			removed = true
		}
	}
	return removed
}

// PurgeWorkspace removes every entry in the shared workspace except `.git`.
//
// @purpose Implements the operator's explicit `agy-accounts clean --workspace`, and nothing else.
// @rationale This used to run on every Release, which deleted the agent's own output between turns and
// caused an unbounded rewrite loop. It is now reachable only from a deliberate command, so the durable
// workspace stays durable by default.
// @preconditions The configured workspace root must pass the guard; otherwise nothing is deleted.
// @param None.
// @returns The number of top-level entries removed.
// @throws None; failures are logged.
// @invariants O(entries); never removes `.git`; refuses any path the guard rejects.
func (w *Worker) PurgeWorkspace() int {
	// Validate against the PARENT of the configured root: with the shared workspace the target IS the
	// root, which the guard refuses by design (it exists to stop a recursive delete of a root). Its
	// parent check keeps every other protection: refuses filesystem root, home, symlinks, and any path
	// that escapes.
	root := w.cfg.Storage.EffectiveWorkspaceDir()
	guardRoot := root
	if parent := filepath.Dir(filepath.Clean(root)); parent != "" {
		guardRoot = parent
	}
	if err := validateWorkspaceRoot(guardRoot, w.Cwd); err != nil {
		w.logger.Error("refusing to clean workspace: guard rejected the path", "cwd", w.Cwd, "err", err)
		return 0
	}
	entries, err := os.ReadDir(w.Cwd)
	if err != nil {
		return 0
	}
	removed := 0
	for _, entry := range entries {
		if entry.Name() == ".git" {
			continue
		}
		if err := safeRemoveEntry(w.Cwd, entry.Name()); err != nil {
			w.logger.Warn("failed to remove workspace entry", "entry", entry.Name(), "err", err)
			continue
		}
		removed++
	}
	return removed
}

// Close gracefully terminates the worker process.
//
// @purpose Stops the subprocess and its transport exactly once per lifecycle.
// @rationale Reads the live pair under the runtime lock so a concurrent Start/SetRuntime cannot hand
// back a half-installed bundle, and copies both pointers out before closing so the termination itself
// is never performed while holding the lock (Close can block for the kill grace period).
// @preconditions w is initialised.
// @returns None.
// @throws None; termination errors are best-effort.
// @invariants O(1); never holds mu across the blocking terminate call.
func (w *Worker) Close() {
	transport, process := w.Runtime()
	if transport != nil {
		_ = transport.Close()
	}
	if process != nil {
		_ = process.Terminate(w.cfg.Pool.ProcessKillGracePeriod)
	}
}

// Runtime returns the currently installed transport and process.
//
// @purpose Gives the lease path and the turn executor one synchronised accessor.
// @rationale Both fields are replaced wholesale by Start while other goroutines read them; returning
// them together means a caller can never observe a transport without the process that feeds it.
// @preconditions None.
// @returns transport and process, either of which may be nil before the first Start.
// @throws None.
// @invariants O(1); safe for concurrent use.
func (w *Worker) Runtime() (*acp.Transport, *acp.Process) {
	w.mu.RLock()
	defer w.mu.RUnlock()
	return w.transport, w.process
}

// SetRuntime installs a fresh transport/process pair.
//
// @purpose Publishes the pair Start just built, and lets tests inject a stub pair.
// @rationale One setter for both fields keeps the invariant that a published transport always has a
// process; two independent setters would allow a reader to see a transport whose process is missing.
// @preconditions Both pointers are fully initialised, or nil to clear them.
// @param process The spawned subprocess handle.
// @param transport The transport bound to that subprocess.
// @returns None.
// @throws None.
// @invariants O(1).
func (w *Worker) SetRuntime(process *acp.Process, transport *acp.Transport) {
	w.mu.Lock()
	w.process = process
	w.transport = transport
	w.mu.Unlock()
}

// RuntimeProcess returns the installed process handle, or nil.
//
// @purpose Lets the lease path test liveness without exporting the field.
// @rationale The check happens on the hot path, so it needs the synchronised value but not the whole
// bundle; a single accessor keeps the field unexported.
// @preconditions None.
// @returns The process, or nil before the first Start.
// @throws None.
// @invariants O(1).
func (w *Worker) RuntimeProcess() *acp.Process {
	w.mu.RLock()
	defer w.mu.RUnlock()
	return w.process
}

// Transport returns the installed transport, or nil.
//
// @purpose Keeps turn execution independent of the locking details.
// @rationale A turn needs the transport many times; taking the read lock per call is cheap and keeps
// the field unexported so no caller can bypass synchronisation.
// @preconditions None.
// @returns The transport, or nil before the first Start.
// @throws None.
// @invariants O(1).
func (w *Worker) Transport() *acp.Transport {
	w.mu.RLock()
	defer w.mu.RUnlock()
	return w.transport
}

// Capabilities returns the capabilities negotiated by the last initialize handshake.
//
// @purpose Lets the session lifecycle honour what the agent actually advertised.
// @rationale Written by Start on the recycle path while turns read it, so it needs the same guard as
// the transport it belongs to.
// @preconditions None.
// @returns The negotiated capabilities; the zero value before the first Start.
// @throws None.
// @invariants O(1).
func (w *Worker) Capabilities() acp.AgentCapabilities {
	w.mu.RLock()
	defer w.mu.RUnlock()
	return w.capabilities
}

// SetCapabilities records the capabilities of a negotiated handshake.
//
// @purpose Publishes the capability block together with the transport it describes.
// @rationale Called only from Start, but kept separate so the initialize result is parsed before
// anything is published and a rejected protocol never leaves partial capabilities visible.
// @preconditions caps comes from acp.ParseAgentCapabilities.
// @returns None.
// @throws None.
// @invariants O(1).
func (w *Worker) SetCapabilities(caps acp.AgentCapabilities) {
	w.mu.Lock()
	w.capabilities = caps
	w.mu.Unlock()
}

// CreatedAt returns when this worker's current process generation started.
//
// @purpose Lets the uptime ceiling be evaluated without touching an unsynchronised field.
// @rationale The recycle path resets it while another path may read it; the lock removes the race.
// @preconditions None.
// @returns The generation start time.
// @throws None.
// @invariants O(1).
func (w *Worker) CreatedAt() time.Time {
	w.mu.RLock()
	defer w.mu.RUnlock()
	return w.createdAt
}

// ResetUptime stamps a new process generation.
//
// @purpose Keeps the uptime ceiling measured from the current process, not the original worker.
// @rationale A recycled worker that kept its original timestamp would be recycled again immediately,
// producing a respawn loop.
// @preconditions None.
// @returns None.
// @throws None.
// @invariants O(1).
func (w *Worker) ResetUptime() {
	w.mu.Lock()
	w.createdAt = time.Now()
	w.mu.Unlock()
}

// Touch records that the worker served a lease.
//
// @purpose Keeps `last_active` truthful for diagnostics.
// @rationale Both timestamps live under the same lock so a reader never sees a half-updated pair.
// @preconditions None.
// @returns None.
// @throws None.
// @invariants O(1).
func (w *Worker) Touch() {
	w.mu.Lock()
	w.lastActive = time.Now()
	w.mu.Unlock()
}

// LastActive returns when this worker last served a lease.
//
// @purpose Reports idle time without an unsynchronised field read.
// @preconditions None.
// @returns The last lease time.
// @throws None.
// @invariants O(1).
func (w *Worker) LastActive() time.Time {
	w.mu.RLock()
	defer w.mu.RUnlock()
	return w.lastActive
}

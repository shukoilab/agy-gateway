# Changelog

All notable changes to the `agy-gateway` project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [3.18.0] - 2026-11-28

### Features

* **cli,auth,config,pool,server:** v3.18.5 — multi-account durability, CLI TIER/quota columns, history-budget derivation, worker race fix ([5953770](https://github.com/shukoilab/agy-gateway/commit/59537702ad6a2ab76d74a17e865bc9c079f618e7))

## [3.18.5] - 2026-11-28

### Features

* **history-budget:** derive `max_history_tokens` from model window × `history_window_fraction` (default 0.8); explicit config still wins; env override `AGY_GW_HISTORY_WINDOW_FRACTION`; validation; Debug logs show resolved `contextWindow` and `historyBudgetTokens`
* **worker-pool:** bundle runtime state (Process, Transport, Capabilities, CreatedAt, LastActive) behind `sync.RWMutex` with accessors; single transport snapshot per turn; fixes data race between recycle goroutine and turn handlers
* **config:** default `max_history_tokens=0` (derive from window), `history_window_fraction=0.8`; sample configs updated to ship 0/0.8 instead of 60000
* **cli:** per-family quota columns via `QuotaFamilyOfBucket` (Gemini 5H/WK, 3P 5H/WK, OTHER); `EnsurePlans` reads plans once per process

### Bug Fixes

* **planner:** verbatim body double-count in `renderedOverheadChars` and `intactSizes` causing negative allowance fixed; `IntactCap` floored to minimum; water-filling replaces naive even split; dead `ToolResultCharsCap` removed
* **compaction:** cap 0 now means "keep intact" not "no compaction"; both caps floored to 400 chars minimum
* **cli:** `TIER Unknown` fixed by `Manager.EnsurePlans` (once-per-process plan read); quota families separated per account row
* **worker:** nil transport now returns explicit error instead of panic; `Close()` snapshots transport/process under read-lock and terminates outside lock

## [3.17.0] - 2026-11-28

### Features

* **accounts:** implement multi-account CRUD, allocation, workspace durability and quota-refusal failover ([6ad561b](https://github.com/shukoilab/agy-gateway/commit/6ad561b6e921bfee73aed3afbcd1b19a998734e5))
* **acp:** align gateway with the Zed reference implementation ([30c80f1](https://github.com/shukoilab/agy-gateway/commit/30c80f17b030a34155ab04853df524c5e0732552))

## [3.16.8] - 2026-11-27

### Bug Fixes

* **prompt:** stop long agentic sessions from looping on repeated tool calls ([e5293e7](https://github.com/shukoilab/agy-gateway/commit/e5293e7e1fdfe6480836dbdfeb1fad4048f476f4))

## [3.16.7] - 2026-11-27

### Bug Fixes

* **auth:** purge deleted accounts and stop rotation from selecting them ([3453a76](https://github.com/shukoilab/agy-gateway/commit/3453a760a1ee8ec2284e81e7f3af371f88f834a5))

## [3.16.6] - 2026-11-27

### Bug Fixes

* **pool:** boot with an empty vault and onboard without a restart ([dc7ff3d](https://github.com/shukoilab/agy-gateway/commit/dc7ff3d74a50c36fa3f8f41f2dec40337e5393d0))

## [3.16.5] - 2026-11-27

### Bug Fixes

* **openai:** give every streamed tool call its own index ([9ca3eb2](https://github.com/shukoilab/agy-gateway/commit/9ca3eb236bb8c113e484088ac0c29245aa248bae))

## [3.16.4] - 2026-11-27

### Bug Fixes

* **translate:** restore tool-call ids and bound conversation history ([43c9c64](https://github.com/shukoilab/agy-gateway/commit/43c9c64f8f1a2ca36d6a4d083bdcdad08880533f))

## [3.16.3] - 2026-11-27

### Bug Fixes

* **acp:** deliver system prompt as prompt block, drop append carrier ([b52091c](https://github.com/shukoilab/agy-gateway/commit/b52091c466e1c527952d3671cb761b0f602a3d9d))

## [Unreleased]

### Bug Fixes

- **The history budget now follows the served model's context window instead of a fixed 60 000 tokens, which removes the remaining cause of the agent loop.** A measured 115-message opencode session (`ses_dde53125fffepKxk7Wt7MoPWKn`) was replayed through the real translator: at the shipped `AGY_GW_MAX_HISTORY_TOKENS=60000` it rendered 43% of itself and truncated 105 of 137 tool results to roughly 1.1 KB. The one `read` at sequence 490 was cut so that exactly the eight lines the agent needed — `messages: formattedMessages, stream: true`, `upstreamPayload.temperature`, `max_tokens` — fell inside the omitted middle, which is why that file was re-read **16 times** and one offset 7 times. `agy`'s own compaction cannot cause this: it triggers at a 1 048 576-token window and keeps the first user turn. `max_history_tokens` now defaults to `0`, meaning "derive from the model": window × `execution.history_window_fraction` (new, default `0.8`, env `AGY_GW_HISTORY_WINDOW_FRACTION`, validated to `(0, 1]`), so Gemini 1M → 838 860, Claude 200K → 160 000, GPT 128K → 102 400, and an unknown model falls back to the smallest catalog window rather than becoming unbounded. Replaying the same session: **zero turns dropped in every scenario** (previously turns were dropped at 60 K), zero results compacted at 1M and 200K, 52 compacted at 128K, and the explicit 60 000 override now also keeps every turn. Two further defects found by the new tests are fixed: the verbatim group's bodies were charged against the overhead *and* reserved again through the planner, which drove the allowance negative for a single oversized result and rendered a 4-message conversation as 105 characters; and a cap of `0` meant "leave the body untouched", so a result could still be forwarded whole under a constrained budget — both caps are now floored at the minimum that still identifies a result.

- **`agy-accounts list` no longer reports `TIER Unknown` or mixes quota families.** The `TIER` column is fed by a plan cache that only the daemon boot sequence, the add wizard, `switch` and `rotate` ever filled, so the standalone CLI binary — which never runs any of them — rendered `Unknown` for every account while the vault itself reported `plan: "Pro"`. `List` now calls a new `Manager.EnsurePlans`, which performs that read at most once per process (a failed attempt is deliberately not retried, so an unreachable vault cannot make every listing pay the ~1.9 s subprocess cost). Separately, the `5H QUOTA`/`WEEKLY` columns assigned both windows into shared variables while iterating every group, so each provider family overwrote the previous one: a live account printed `7.3%` weekly while its Gemini weekly was `86.2%`, making a healthy account read as nearly exhausted. Each family now has its own columns, derived from bucket ids via `auth.QuotaFamilyOfBucket` — the same vocabulary eligibility uses — and a bucket whose family cannot be attributed goes to a separate `OTHER` pair rather than being forced into a known family's column.

- **An exhausted account no longer shows the user a subscription upsell; the request is served by another account instead.** `agy` reports quota exhaustion as a *successful* turn carrying a plain assistant message — `"⚠ Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 160h23m9s."` with `stopReason: end_turn`. There was no error, so no failover ever ran and the message was forwarded to the client verbatim as the model's answer. The turn executor now recognises that text while it is still a stream prefix (so ordinary answers gain no latency), suppresses it entirely, and returns a typed `ErrQuotaRefusal` that the existing rotation machinery consumes. Three follow-on defects are fixed with it: the cooldown now uses the reset window the upstream states (a six-day weekly window was previously cooled for the 30-minute default, so the account was retried twice an hour for six days); only the quota family the requested model draws from is cooled, keeping the account's other independent window in rotation; and a stated refusal now always records its cooldown even on the final retry attempt, so the account is no longer re-leased on every subsequent request. When no eligible account remains, the request answers one `429 all_accounts_cooling` with a `Retry-After` derived from the earliest reset instead of repeating attempts and ending in a generic `500`.
- **Multi-account handling is now truthful end to end.** Five independent defects made account CRUD, allocation and rotation unreliable. (1) `Sync` read the vault with `agy-auth list --all --json`, which omits `plan`, `auth_method` and `expired`, so every account displayed as Free, the paid-tier branch was dead code, and `expired=true` — a normal access-token refresher state, verified by `agy -p` answering normally with that credential — was mapped to `AUTH_EXPIRED`. It now reads `list --json --no-usage` (155 ms instead of 1960 ms, with the fields it actually maps), and plan labels come from a separate cached read rendered `Unknown` when upstream omits them. (2) The `strings.Contains(modelID, "opus")` paid-tier rule was fabricated: a Free account was measured serving `claude-opus-4-6-thinking`, so the rule would have refused working traffic; it is deleted and entitlement is whatever upstream accepts. (3) Free accounts reported `quota_error forbidden` from `agy-auth usage` while `agy -p "/usage"` answered in full (71% / 95%), leaving them permanently unproven and never coolable; the poller now borrows each refused account's credential in a scratch HOME and reads quota with `agy`, gated to the error classes that can actually improve (`forbidden`, `unsupported`, `invalid_response`). (4) Deleting an account deleted one token file per worker and was bounded by `worker_count`, so surplus homes kept a live refresh token (one world-readable) along with the account's conversations, summaries and brain artifacts; the purge now removes the whole `w<N>` home for every `w<digits>` directory on disk, and a boot reaper plus `agy-accounts clean` remove orphan homes. (5) `switch` and `rotate` only mutated the vault's global credential while every worker kept its own materialised token, so the admin API reported success with no effect; both now rebind workers, respawn them, and return the per-worker `from` → `to` transitions. Allocation strategies also behave as named: `round_robin` previously ignored eligibility and could hand out a cooling account at boot.
- **The workspace is now durable and shared, which removes the remaining agent-loop source.** Each worker used to run in its own directory that was wiped on every release (everything except `.git`), together with `conversations/*` and `brain/*`. Any file the agent wrote therefore vanished before the next turn, so it rewrote it forever — the same failure mode as the history-budget bug, reached from the filesystem. All workers now run in one configured directory (`storage.workspace_dir`, default `<workspaces_root_dir>/shared`) that is never cleared on a request path; only account-owned caches are purged, and only when a worker is rebound to another account. Clearing the workspace is the explicit `agy-accounts clean --workspace`. Because the directory is a plain path, it can be bind-mounted so opencode, Hermes or any editor does real file CRUD against the same files the agent sees. When the caller sends a conversation id (`x-session-affinity`, `X-Session-Id`, `Session-Id`, `x-opencode-session`, `x-opencode-session-id`, or the body field `prompt_cache_key` — all of which existing harnesses already send) the turn runs in `<workspace_dir>/<sha256>` instead, so conversations cannot collide; the id never influences which account serves the turn, and a caller that sends none behaves exactly as before. `execution.clean_workspace_between_requests` and `AGY_GW_CLEAN_WORKSPACE` are gone as dead knobs.
- **Model discovery no longer depends on which worker directories happen to exist.** It scanned `w0..w{worker_count-1}` plus `$HOME`, so an account added with `worker_count=1` contributed nothing and the 12-model catalog only appeared because surplus homes survived the purge bug. Discovery now borrows one credential (an existing worker home with a token, else a scratch home holding the vault's active account — a Free and a Pro account were measured returning a byte-identical catalog), caches in process, and reports `503 model_discovery_failed` when accounts exist but nothing could be enumerated, instead of a misleading `model_not_found`.
- **The `initialize` payload now matches the reference client instead of a hardcoded stub.** `clientInfo`, `clientCapabilities` and `protocolVersion` were literals inside `pool.Worker.Start`, advertising `fs:false, terminal:false` and no session/auth/elicitation blocks. The agent therefore had no filesystem or terminal access and behaved differently from the editor configuration every conclusion in `docs/acp-conformance.md` was measured against. The payload is now built by `acp.BuildInitializeParams` from a validated `identity` / `capabilities` profile (default: the reference `zed` fingerprint), and the `fs/*` and `terminal/*` handlers those capabilities promise are implemented in `internal/acp/client_handlers.go`. Advertising a capability without its handler stalls the turn, so startup validation keeps them in sync.
- **Images are forwarded to the agent instead of being dropped or refused.** `openai.ChatMessage.ContentString()` decoded only text parts, silently discarding `image_url`; the Anthropic translator replaced image blocks with the literal `[Image Attached]`; and `acp.PromptBlock` had no field to carry the payload, so `vision_mode: flatten` could never work. Image parts now decode in both providers, travel as real ACP image blocks for the newest turn, and are resolved through a single `internal/media` policy that refuses non-`http(s)`/`data:` schemes, private and link-local hosts, oversized payloads and non-image content types. `vision_mode` defaults to `auto`; `flatten` was removed because it never had an implementation.
- **The per-turn MCP bridge is dialled over a Unix socket in the worker's TMPDIR instead of HTTP with a bearer token.** The token was deleted when a session ended while a bridge call could still be in flight, so production logged 104 `mcp session token invalid` rejections in 24 hours — one per request — and the bridge exited reactively on `401`. The socket path (directory `0700`, socket `0600`) is now the capability itself, session end arrives as EOF, and the `/internal/mcp/` HTTP route is gone.
- **Sampling parameters ACP cannot express are reported instead of silently ignored, and ACP errors map to provider-native shapes.** `execution.unsupported_parameter_policy` selects `ignore` (accept, name each parameter in `X-Agy-Ignored-Params`) or `reject` (provider-native `invalid_request_error` naming the first one); previously every unrepresentable field was dropped with no signal. `-32602` now answers `400 invalid_request_error` with `param` set only when the message actually names a caller-fixable option, and `-32601` answers `500 api_error` instead of leaking the upstream method name. Gateway-invented codes (`unsupported_value`, `image_not_supported`) are gone.
- **The applied model, reasoning level and agent-generated session title are returned as headers.** `X-Agy-Model`, `X-Agy-Thought-Level` and `X-Agy-Session-Title` (sync only) report facts neither provider schema can carry. A reasoning level the selected model does not offer is now applied as the model's default and reported, instead of being rejected; previously the fallback was logged at Debug and the requested value was silently discarded.
- **Long agentic sessions no longer loop on repeated tool calls.** Three independent defects drove the observed restart: (1) the history budget enforced itself by deleting whole turns, so a 156-turn session lost 94 assistant turns — including the operating instructions and the model's own prior conclusions — and the agent re-read the same files indefinitely, believing the workspace empty; the budget now compacts the oldest tool results (head and tail kept, omitted span marked) and keeps every turn, dropping turns only when prose alone exceeds it, and it holds back a tenth of the budget because the 4-chars-per-token estimate is optimistic for tool output. (2) `mcp.client_tool_calling.tool_call_collect_window` acted as a one-shot deadline from the moment a tool call arrived and was never reset, so a reasoning model that kept thinking longer than one window (TTFT reached 63 s) had its turn cancelled mid-generation, discarding the reasoning and later calls; it is now an idle watchdog re-armed by every streamed text and thought chunk, and when it fires it sends `session/cancel` followed by one more window of grace so already-queued updates still reach the client. (3) The OpenAI translator copied its whole history buffer twice per message to test for a trailing header, making rendering quadratic (1.48 s and 3.7 MB per request on the real transcript); it now tracks the state, and rendering is linear. Both translators share the sizing rule, and Anthropic no longer uses a fixed per-result cap.
- **Deleting an account now purges it and rotation can no longer select it.** Four separate gaps made deletion incomplete. (1) `pool.reconcileWorkerAccount` reused the worker's stale account snapshot when the bound id was absent from the vault, so a deleted account still reported HEALTHY and the lease was granted against it — rotation kept landing on a deleted account until a restart cleared the binding; an absent binding is now treated as unusable and the worker is rebound. (2) The daemon only resynced the vault while the account set was empty, so a removal performed through the CLI left the deleted account in memory indefinitely; `QuotaPoller.Poll` now resyncs every interval. (3) The per-worker credential copies under `workers/w*/…/antigravity-oauth-token` were never removed, so a deleted account kept a usable plaintext refresh token on disk; `Manager.Sync` now deletes them when the vault stops reporting an account. (4) `RemoveAccount` ran `agy-auth remove --yes` without `--logout`, leaving the gateway's own live mirror token in place; it now passes `--logout` and resyncs immediately so a removal takes effect without a restart. Also: a rotated worker is now tainted, so its running `agy` process is respawned and actually uses the newly installed credential instead of the deleted account's token it authenticated with at spawn time.
- **Universal harness compatibility: the consumer system prompt no longer travels through `_meta.antigravity.systemPrompt.append`.** agy inspects that field with a policy guard which answers certain instruction text with a synthetic `429 ResourceExhausted` while emitting zero ACP updates, so the turn hung until the client disconnected. Any harness whose persona tripped the guard appeared to receive no output at all — not merely no reasoning (reproduced with Hermes v0.23.4: 0 data frames in 300s; the same text as a prompt block produces 6-8 chunks plus tool calls in under 14s). The prompt is now always prepended as the first `session/prompt` block, so one code path behaves identically for every client and every model.
- **`execution.system_prompt_channel` removed along with the append carrier.** The knob existed only to choose between a working path and a broken one. A stale `system_prompt_channel` key or `AGY_GW_SYSTEM_PROMPT_CHANNEL` env var now produces a startup warning with no behavioural effect, rather than silently restoring the hang.
- **Vendor system-prompt capability parsing removed.** `AgentCapabilities.SupportsVendorSystemPrompt` and the per-worker warning it drove are gone with the carrier they described.
- **SSE status is written once.** `internal/anthropic/sse.go` no longer calls `WriteHeader` in its constructor, and both writers expose `Committed()`, so a failure before the first byte returns a truthful HTTP status instead of a JSON body after a committed 200 (the `superfluous response.WriteHeader` warnings in the log).
- **Unsupported OpenAI/Anthropic parameters are accepted instead of policed.** The `unsupported_param_policy` setting is gone: every parameter a harness sends is accepted, values agy supports are mapped, and the rest are ignored. Harnesses that send extra fields work unmodified.
- **`mcp-bridge` exits when its session is gone.** A 401 from the loopback server used to log and loop forever; it now terminates, so session teardown no longer leaks a blocked child process.
- **Anthropic thinking signatures are content-derived.** Every thinking block previously carried the same signature (an HMAC over the empty string). They now hash the block's own text.
- **A fresh install boots instead of crash-looping on an empty vault.** `pool.NewPool` failed with `no accounts are stored in the vault; run agy-auth login before starting the gateway`, `main` turned that into `os.Exit(1)`, and `restart: unless-stopped` restarted the container forever. A new install therefore never came up, and the step that fixes it — running `docker exec -it agy-gateway agy-accounts` to add an account — was impossible to perform on a container that never stayed running. The pool now boots with zero workers when the vault is empty: HTTP, `/healthz`, and the admin API serve normally, `/readyz` reports `not_ready`, and inference answers `429 no_accounts`. Once an account exists the pool provisions its workers on the first request (`Pool.ensureWorkers`), the quota poller re-reads the vault while it is still empty, and model discovery re-runs when the account count changes, so onboarding needs no restart.
- **Every parallel tool call keeps its own index, so clients stop merging them into one unparseable call.** The OpenAI streaming path emitted `index: 0` for every tool-call delta. OpenAI clients fold deltas that share an index into a single call and concatenate the argument fragments, so a turn producing several parallel calls (opencode routinely issues four `read` calls at once) arrived as one call whose `arguments` was `{"limit":300,…"}{"limit":300,…"}{…}` — invalid JSON, so the client's parse failed and **every `read` tool invocation failed**. Each delta now carries a monotonically increasing per-turn index (`ToolCallIndexer`), mirroring the block index the Anthropic path already assigned. Verified live: four parallel `read` calls arrive as indexes 0..3, each a well-formed argument object.
- **A synthetic 429 no longer cools a healthy account.** When the agent produces zero tokens and the account's measured quota is still above `accounts.min_remaining_quota_pct`, the failover coordinator refuses the turn without marking the account exhausted for five hours.
- **Historical tool calls now carry their id, so the agent can tell executed calls from proposed ones.** The flattened transcript rendered every assistant tool call as `[Assistant called tool X with arguments: …]` with no id, while the result line was `Tool Output (id: call_…): …`. In a real 447-message Hermes session that produced 222 call lines with 0 ids against 220 distinct result ids with 0 references: no call could be linked to its result, so the model re-issued probes it had already run. Each call now renders as `[Assistant called tool X (id: call_…) with arguments: …]`, matching its result line. Measured on that same history: 222 call ids, 222 result ids, 222 matched, 0 orphans.
- **Conversation history is bounded, which stops the agent from looping on long sessions.** Nothing limited how much history reached `agy`; the 447-message session was flattened into one 625 KB prompt block and forwarded in full (153,793 prompt tokens). Above roughly 100K tokens the agent stops converging and re-issues the same tool call indefinitely. `execution.max_history_tokens` (`AGY_GW_MAX_HISTORY_TOKENS`, default `60000` estimated tokens, `0` disables) now drops the middle turns beyond the budget while keeping the opening turn and the newest instructions and file contents, rendering the same session at 60,008 tokens. A live replay of the bounded render with `gemini-3.8-flash-low` converged in 10.5 s with a single sensible tool call, where the unbounded history looped.

## [3.16.2] - 2026-11-26

### Bug Fixes

* **release:** strip any heading level the tag action emits ([2e9a5b4](https://github.com/shukoilab/agy-gateway/commit/2e9a5b4a955b73da86fff2e339c78bce9bd03a73))

## [3.16.1] - 2026-11-26

### Bug Fixes

* **release:** stop nesting the changelog heading on release ([3567ff3](https://github.com/shukoilab/agy-gateway/commit/3567ff39d0c69d0dbd2257cf16db8b1e15343e42))

## [3.16.0] - 2026-11-26

### Features

* **release:** enforce single-source version synchronization ([8c4b276](https://github.com/shukoilab/agy-gateway/commit/8c4b276d187ab810484c3e40e46d469cff24ca5a))


### Bug Fixes

* **release:** align version with v3.15.1 and let CI validate release commits ([178b321](https://github.com/shukoilab/agy-gateway/commit/178b321fc661cbbee2aad1991d03bfb97ef2dd02))

## [3.13.0] - 2026-11-26

### Changed
- **YOLO Mode Is Now a Product Invariant (`internal/acp`, `internal/pool`)**:
  - The agent is always launched as `agy acp --dangerously-skip-permissions`, sourced from a single
    `acp.SpawnArgs()` function. No environment variable, YAML key, or request field can alter it.
  - Verified against a live agent: the flag alone yields zero permission requests and unblocked file
    CRUD, so auto-approval no longer needs a policy switch.
  - Removed `transport.autoApprove`, `SetAutoApprovePermissions`, `AutoApprovePermissions`, and the
    deny branch that answered `cancelled` + `session/cancel`. A permission request is now always
    answered with the highest-priority `allow*` option, so no configuration can stall a turn.

### Removed
- **Configuration knobs** (stale files still boot; each present key logs one warning):
  `execution.acp_session_mode` / `AGY_GW_ACP_SESSION_MODE`, `execution.auto_approve_permissions` /
  `AGY_GW_AUTO_APPROVE_PERMISSIONS`, `execution.system_prompt_channel` /
  `AGY_GW_SYSTEM_PROMPT_CHANNEL`, and `binaries.agy_acp_args` / `AGY_GW_AGY_ACP_ARGS`.
- **Hardcoded prompt injection**: `DefaultExecutionProtocol` and the literal
  `"AUTHORITATIVE SYSTEM INSTRUCTIONS ..."` banner. An absent consumer prompt now means an absent
  `_meta`, not a gateway-authored persona.
- **Dead delivery and mode surface**: the spec-level `systemPrompt` field (agy accepts and silently
  discards it), the `standard`/`vendor`/`both` channel resolution, the plan/build prompt-fold
  fallback, the session-mode config push, `SessionModeState`/`SessionMode`, and four capability
  flags that no longer have a consumer.
- A duplicate `AGY_GW_CLEAN_WORKSPACE` read that shadowed the effective handler.

### Fixed
- `TestSpawnProcess_TerminateReapsGroup` raced the kernel: `SIGTERM` is delivered asynchronously, so
  the process-group liveness probe could observe a backgrounded child milliseconds after reaping.
  The assertion now polls briefly instead of racing, which removes a pre-existing full-suite flake.

### Added
- `tests/e2e_yolo_mode_test.py`: an end-to-end suite on both `/v1/chat/completions` and
  `/v1/messages` using `gemini-3.8-flash` at low effort. Turn 1 declares a read-only plan directive
  and must emit no write tool call and leave no file; turn 2 declares a build directive and must
  create the file, with a per-turn stall detector; turns 3-4 read the file back through the client
  tool and assert the model echoes the exact contents from a follow-up request that carries the tool
  result.

---

## [3.12.0] - 2026-11-25

### Added
- **Default Execution Protocol & Dynamic System Prompt Mode (`internal/acp`, `internal/server`)**:
  - Engineered native ACP v1 `SystemPrompt` schema with polymorphic `mode` (`"override"` vs `"append"`).
  - Implemented immutable `DefaultExecutionProtocol` enforcing strict language mirroring, first-principles analysis, high-signal directness, and Chain-of-Verification (CoVe) checklist when no consumer system prompt is provided.
  - Automatically preserves consumer-provided system prompts seamlessly using `mode: "append"`.
- **Full Canonical ACP v1 Protocol Alignment (`internal/acp`, `internal/pool`)**:
  - Aligned JSON-RPC error codes with official ACP v1 spec (`-32700`, `-32600`, `-32601`, `-32602`, `-32603`, `-32800`, `-32000`, `-32002`).
  - Added strongly-typed ACP structures: `EnvVariable` (`name`/`value`), multi-transport `MCPServerInfo` (`stdio`, `http`, `sse`), `UsageUpdate`, `UsageCost`, and `PermissionOutcome` (`optionId`).
  - Refactored `Worker` client capabilities handshake: set `terminal: false` boolean, removed non-standard capabilities root.
- **In-Memory Loopback MCP Server Engine (`internal/mcp`, `cmd/agy-gateway`)**:
  - Engineered `LoopbackServer` providing in-memory session registration, JSON-RPC 2.0 lifecycle, and stdio bridging (`mcp-bridge`).
  - Native ACP MCP injection via `mcpServers` parameter in `session/new`, completely eliminating simulated `<tool_call>` prompt injection.
  - Implemented `MatchAndNormalizeToolName` for canonical tool mapping (`mcp_client-tools_write_file` -> `write_file`) and transparent filtering of internal agent scaffolding tools (`update_steps`, `update_focus`).
- **Centralized Semantic Versioning (`internal/version`)**:
  - Introduced `internal/version` package providing a single source of truth for runtime semver (`3.12.0`).
  - Added build-time dynamic injection support via `-ldflags="-X agy-gateway/internal/version.Version=..."`.
  - Harmonized all User-Agent headers, Docker configurations, ACP `initialize` handshakes, and Swagger schemas to `3.12.0`.

### Fixed
- **Graceful ACP Cancellation & Logging Disambiguation (`internal/server`, `internal/acp`)**:
  - Aligned turn cancellation with official ACP v1 (`schema-v1.26.0`): sending `session/cancel` notification allows `session/prompt` to return its standard JSON-RPC response (`stopReason: "cancelled"`).
  - Eliminated premature context cancellation causing misleading `"openai non-streaming turn unblocked cleanly upon early termination"` and `"unmatched response ID received"` logs.
  - Resolved non-reentrant mutex deadlock in Anthropic streaming tool calling.

---

## [3.9.4] - 2026-11-24

### Added
- **Polymorphic ACP Content Chunk Unmarshaling (`internal/acp`)**:
  - Implemented custom `UnmarshalJSON` on `ContentChunk` supporting single JSON objects (`{"type":"text","text":"..."}`), JSON arrays of objects (`[{"type":"text","text":"..."}, ...]`), arrays of raw strings (`["..."]`), and primitive JSON strings.
  - Flattens and deterministically concatenates multi-chunk text payloads, eliminating all `json: cannot unmarshal array into Go struct field SessionUpdate.update.content of type acp.ContentChunk` deserialization failures.
  - Added full test coverage in `internal/acp/protocol_test.go` (`TestSessionUpdate_PolymorphicContentChunk`).
- **Comprehensive Debug Observability (`internal/acp`, `internal/server`)**:
  - Added structured debug logging when `AGY_GW_LOG_LEVEL=debug` for incoming ACP notifications (`session/update`, `session/request_permission`) with raw parameter size and parsed chunk types.
  - Added detailed request metrics logging across OpenAI and Anthropic handlers (translated prompt blocks, system prompt length, time-to-first-token latency, and detected tool calls).
- **Enterprise Concurrent Multi-Adapter Stress Test Suite (`tests/e2e_stress_test.py`)**:
  - Implemented high-concurrency multi-adapter test runner (`ThreadPoolExecutor`) testing parallel autonomous sessions simultaneously across both OpenAI (`/v1/chat/completions`) and Anthropic (`/v1/messages`) protocols in both streaming and non-streaming modes.
  - Validates isolated per-worker project workspaces (`/tmp/stress-workspaces/worker_*`), multi-turn tool calling, assertion execution via bash, zero turn header leakage, and sustained container health under load.
- **Automated End-to-End Code Editor Verification Suite (`tests/e2e_code_editor_test.py`)**:
  - Built an autonomous multi-turn test runner operating on `/tmp/test-project` that exercises basic code editor tools (`write_file`, `read_file`, `edit_file`, and `bash`).
  - Verifies multi-turn tool calling, disk state mutation, assertion execution, absence of turn header leakage, and clean zero-error gateway streaming.

### Fixed
- **Autonomous Multi-Turn Hallucination Elimination & Real-Time Stop Sequence Truncation (`internal/openai`, `internal/anthropic`, `internal/mcp`)**:
  - Eliminated autonomous multi-turn simulation loops where models simulated subsequent user turns and tool outputs (`User: [Tool Execution Results]\nTool Output (id: ...): ...`) within a single API request stream.
  - Hardened system prompt tool envelope directives in `VirtualAdapter.BuildToolsPromptEnvelope` and `BuildActiveContinuationCue` with strict invariants: one turn per request, absolute prohibition on simulating tool execution results or user messages, and forbidden transcript labels.
  - Implemented real-time stop sequence detection and stream truncation in `StreamParser` across both OpenAI and Anthropic adapters: as soon as the model attempts to generate `User: [Tool Execution Results]`, `Tool Output:`, or `\nUser:` after emitting tool calls, the stream is truncated cleanly at the turn boundary and `IsTerminated()` prevents further processing.
  - Added line-level `sanitizeTextContent` filtering to strip any residual internal gateway markers from emitted text deltas.
  - Enhanced `ParseCompleteResponse` for non-streaming mode to truncate at the first hallucinated turn marker after tool calls and sanitize output text.
  - Added regression test suites in both adapters (`TestStreamParser_StripHallucinatedPrefix/Stop_sequence_triggers_on_simulated_turn_after_tool_call`, `TestParseCompleteResponse_TruncateSimulatedTurn`).
- **Multi-Turn Tool Turn Deduplication & Continuation Sanitization (`internal/openai`, `internal/anthropic`, `internal/mcp`)**:
  - Implemented `cleanToolOutputContent` / `cleanAnthropicToolContent` in request translators to strip redundant `[Tool Execution Results]` and `User: [Tool Execution Results]` prefixes from incoming messages.
  - Guarded against consecutive duplicate `User: [Tool Execution Results]` turn headers, completely preventing echo loops.
  - Clarified continuation cue directives in `VirtualAdapter.BuildActiveContinuationCue` to explicitly instruct the model: `Do not echo prompt headers, role markers, or transcript labels.`
- **Defensive Stream Parser Role Prefix Stripping (`internal/openai`, `internal/anthropic`)**:
  - Enhanced `StreamParser` in both OpenAI and Anthropic streaming pipelines to detect and strip leading hallucinated turn markers (`Assistant:`, `User: [Tool Execution Results]`) from the initial text delta, preventing model-simulated turn labels from leaking into client agent harness UIs.
  - Added unit test suites verifying full and chunk-split prefix stripping (`TestStreamParser_StripHallucinatedPrefix`).

---

## [3.9.3] - 2026-11-24

### Added
- **Native ACP `systemPrompt.append` Protocol Refactoring (`internal/openai`, `internal/anthropic`, `internal/server`)**:
  - Leveraged native Google Antigravity ACP capability (`agentCapabilities._meta.antigravity.systemPrompt.append`) by forwarding consumer system instructions and tool schemas via `_meta.antigravity.systemPrompt.append` in `session/new`.
  - Replaced artificial prompt-level `<important>` wrapper injection with native upstream system prompt appending, eliminating Claude Sonnet prompt-injection heuristic false positives and ensuring universal compliance across all agent harnesses.

### Fixed
- **Anthropic Streaming Tool-Calling Wire Specification Compliance (`internal/server`, `internal/anthropic`)**:
  - Ensured `content_block_start` for `tool_use` emits an empty input object (`input: {}`) per Anthropic's official streaming specification, delivering arguments exclusively via `input_json_delta`. Completely resolves duplicated argument concatenation (`{"command":"..."}{"command":"..."}`) in OpenCode and Anthropic SDKs.
  - Implemented polymorphic string/object normalization in `internal/anthropic/parser_stream.go` (`normalizeToolInput`), seamlessly supporting both raw JSON objects and stringified JSON payloads.
- **Docker Compose `.env` Dynamic Configuration Ingestion & Duration Parsing Hardening (`docker-compose.yml`, `internal/config`)**:
  - Added `env_file: .env` to `docker-compose.yml` (and `deploy/docker-compose.yml`), ensuring all 12-factor `.env` variables (`AGY_GW_QUOTA_POLL_INTERVAL`, `AGY_GW_POOL_INFERENCE_TIMEOUT`, `AGY_GW_MIN_REMAINING_QUOTA_PCT`, etc.) are automatically injected into the container.
  - Implemented `parseDurationEnv` supporting both standard duration strings (`1800s`, `30m`) and raw integer/float numeric values (`1800`, `60`).
  - Added missing environment variable bindings for `AGY_GW_UNSUPPORTED_PARAM_POLICY`, `AGY_GW_ALLOW_REMOTE_IMAGE_URLS`, `AGY_GW_CLEAN_WORKSPACE`, `AGY_GW_DEFAULT_COOLDOWN_5H`, and `AGY_GW_DEFAULT_COOLDOWN_WEEKLY`.
- **Universal Streaming Parser Tag Fragmentation Protection (`internal/openai`, `internal/anthropic`)**:
  - Implemented closing tag (`</tool_call>`) prefix buffering in `StreamParser.ParseChunk`, preventing partial closing tags split across network chunks from getting swallowed into the tool JSON buffer.
  - Implemented resilient trailing tag recovery in `Flush()`, preventing valid tool calls from leaking as raw plain text into `textDelta` when streams terminate abruptly.
  - Added full-offset boundary testing (`TestStreamParser_SplitCloseTagAllOffsets`) and byte-by-byte streaming tests across both OpenAI and Anthropic adapters.
- **ACP Session Lifecycle Hardening & Complete Zero-Garbage Purge (`internal/acp`, `internal/pool`, `internal/server`)**:
  - Implemented automatic JIT session cleanup via standard ACP `session/close` across all sync and streaming handlers upon request completion.
  - Extended worker workspace cleanup (`CleanWorkspace`) to comprehensively purge ephemeral internal ACP session SQLite databases (`conversations/*`, including `.db`, `.db-shm`, and `.db-wal` write-ahead logs) and brain artifacts (`brain/*`), completely eliminating disk storage leakage across high-throughput agent runs.
- **Client Workspace & Runtime Host Clarification Directive (`internal/mcp`)**:
  - Hardened virtual envelope prompt instructions to clearly state that the engine is connected via an API gateway to an external client workspace, establishing clear host runtime precedence without triggering safety or prompt-injection heuristics.

---

## [3.9.0] - 2026-11-24

### Added
- **Universal Autonomous Agent Anti-Stall & Continuous Execution Engine (`internal/mcp`, `internal/openai`, `internal/anthropic`, `internal/server`)**:
  - **Top-Level Tool Schema Placement**: Relocated tool calling directives and complete JSON schemas into the system `<important>` XML envelope at the beginning of the prompt context, preventing models (e.g. Gemini 3.8 Flash) from misinterpreting buried schema dumps as static chat logs.
  - **Conversational Turn Symmetry for Tool Outputs**: Reconstituted tool messages under structured user turns (`User: [Tool Execution Results]\nTool Output...`) to ensure standard multi-turn symmetry across consecutive tool execution batches.
  - **Active Continuation Priming (`BuildActiveContinuationCue`)**: Injected an active execution loop directive and primed `Assistant: ` turn continuation whenever conversational history terminates with tool outputs, preventing autonomous agent loops (OpenCode, Claude Code, Cursor, Cline, Roo Code, Continue.dev) from stalling into idle state.
  - **Streaming Parser Buffer Recovery & Flush (`Flush()`)**: Added thread-safe buffer flushing in `StreamParser` across both OpenAI and Anthropic adapters, guaranteeing recovery of unclosed tool tags and zero dropped tokens upon stream termination.
  - **Flexible Whitespace Delimiter Parsing**: Upgraded regex pattern matchers (`<%s\s*>...`) in `ParseCompleteResponse` to tolerate varying whitespace within delimiter tags.
  - **Polymorphic Tool Argument Parsing**: Enhanced OpenAI streaming parser to handle both raw JSON objects and stringified JSON payloads without double-escaping arguments.
  - **Streaming Termination Invariant Enforcement**: Added secondary verification of full collected text in streaming handlers to ensure `finish_reason: "tool_calls"` / `"tool_use"` is guaranteed.

---

## [3.5.0] - 2026-11-24

### Added
- **Autonomous Background Auto-Updater Engine (`internal/updater`)**:
  - Background cron-driven scheduler with configurable check intervals (`AGY_GW_AUTO_UPDATE_INTERVAL`, default: `6h`) and optional startup verification (`AGY_GW_AUTO_UPDATE_ON_STARTUP`).
  - Native release manifest resolution for **Google Antigravity CLI (`agy`)** via Google Cloud Run endpoints, supporting streaming `.tar.gz` extraction, decompression bomb protection (500MB threshold), and SHA-512 cryptographic verification.
  - Native release resolution for **`@fikrilal/agy-auth`** multi-account credential manager via GitHub Releases API with automated fallback to the npm registry (`@fikrilal/agy-auth/latest`) and SHA-256 verification.
  - Non-root atomic binary installation in Docker via volume-backed `/var/lib/agy-gateway/bin` prepended to runtime `$PATH`, preventing Linux `ETXTBSY` ("text file busy") collisions while preserving immutable baked binaries as safe fallbacks.
  - Zero-downtime rolling worker pool reload mechanism via `worker.TaintedForRecycle` and `pool.MarkAllForRecycle()`, allowing in-flight streaming requests to finish uninterrupted while respawning updated subprocesses upon release.
  - Administrative REST endpoints:
    - `GET /admin/v1/updater/status` (telemetry, versions, binary paths, next cron schedule).
    - `POST /admin/v1/updater/check` (on-demand upstream check and binary upgrade).
  - CLI subcommand integration:
    - `agy-gateway update status [--json]`
    - `agy-gateway update check [--json]`
  - Interactive terminal dashboard integration (Option `[11] Auto-Updater & Binary Versions`).

- **Outbound HTTP/HTTPS Forward Proxy Support**:
  - Full compatibility with Docker client proxy configurations (`~/.docker/config.json`) and 12-factor environment variables (`HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY`, `AGY_GW_PROXY_*`).
  - Automatic injection of proxy environment configurations into child processes (`agy acp`, `agy-auth`), with automatic credentials masking (`user:*****@host:port`) in logs.
  - Automated loopback protection ensuring `localhost`, `127.0.0.1`, and `::1` remain exempt to preserve local container healthchecks (`/healthz`).

- **Anthropic Wire Protocol Parity (`/v1/messages`)**:
  - Full support for Anthropic Messages API v1 with dual authentication headers (`x-api-key` and `Authorization: Bearer`).
  - Polymorphic content block parsing (text, reasoning, tool calls).
  - 7-stage Server-Sent Events (SSE) streaming engine compliant with official Anthropic SDK specifications.
  - Real-time thinking and reasoning blocks extraction with cryptographic signatures.

- **Dynamic Model Discovery, Ranking & Runtime Aliasing**:
  - Real-time model enumeration dynamically querying connected accounts.
  - Live scoring and capability ranking integrated with [models.dev](https://models.dev) to elect family champions (Sonnet, Haiku, Opus, Flash).
  - Administrative REST API for manual alias overrides (`/admin/v1/models/anthropic/aliases/*`) and on-demand synchronization (`/admin/v1/models/anthropic/sync`).

- **Interactive Account & Model Management CLI**:
  - Terminal User Interface (`agy-accounts` / `agy-gateway accounts`) featuring interactive menus for account onboarding, quota telemetry inspection, switching, rotation, and model aliasing.

- **OpenAPI 3.0 / Swagger UI Integration**:
  - Interactive API documentation available at `/swagger/index.html` and `/docs` with dynamic host detection and bearer authentication support.

### Changed
- Refactored Docker deployment to isolate writable runtime binaries in `/var/lib/agy-gateway/bin` under UID `10001` (`agygw`).
- Enhanced HTTP client connection management to guarantee explicit stream closures on non-200 responses, mitigating socket leakage.

### Fixed
- Fixed Swagger UI authentication header parsing to accept raw API keys without mandatory `Bearer ` prefixes from browser inputs.
- Resolved race conditions in multi-account worker pool turnover during rate-limit (`429`) failovers.

---

## [3.4.0] - 2026-11-20

### Added
- OpenAI Chat Completions API (`/v1/chat/completions`) streaming and non-streaming support.
- Rolling 5-hour and weekly quota bucket monitoring via `agy /usage`.
- Headless Google OAuth device code onboarding flow.
- Process group supervision preventing zombie child processes upon container shutdown (`SIGTERM`).

# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.0.26] - 2026-12-13

### Fixed
- **Token Usage Now Reflects Each Turn Instead Of The Session's Cumulative Totals:** `agy` reports session-cumulative counters rather than per-prompt figures (verified live: `cache.read` reached 3,211,552 on a 1,048,576 window, 245 of 605 sampled turns reported a prompt above 200k, and the same `cache.read=152,094` appeared three turns in a row), and `AgyWorker.lastTurnUsage` / `usageForInFlightToolTurn()` reused the previous turn's sample on every in-flight tool step, so a conversation starting near 10k tokens jumped past 100k by turn two — every client compacted constantly and lost context. Usage is now counted locally from the text the model actually receives and emits, using the `gemma3` SentencePiece model published by Google (the same artifact and formula as the reference implementation: `prompt = count(visible prompt) + 1` frame token, `completion = count(text) + count(thoughts)`, `reasoning_tokens = count(thoughts)`, `cached_tokens = 0`, `total = prompt + completion`), with the existing character estimate as fallback when the tokenizer cannot load. The model file is downloaded from the pinned URL, SHA-256 verified and cached outside the repository; it is warmed up at startup. Proof: counts match Python `LocalTokenizer` exactly (64/64, 6,065/6,065, 6,007/6,007 across plain and 27k-character prompts), a live tool loop reports 41 prompt / 0 cached on the initial `tool_calls` turn and 213/17 on resume with no repeated sample across steps, and a 1-word answer reports `prompt 6 / completion 1 / total 7`.

## [4.0.25] - 2026-12-12

### Fixed
- **MCP Bridge Tool Calls Are No Longer Rejected As "user denied permission":** On `agy` 1.5.29 a `session/request_permission` for a gateway-proxied tool arrives as `name: "call_mcp_tool"` (verified live: `kind: "execute"`, `title: "MCP Tool ctx_execute"`) and the real identity lives in `rawInput: { ServerName: "bridge", ToolName: "ctx_execute", Arguments: {...} }`. The gate still matched a `mcp_bridge_` prefix, and because of a `name ? ... : title` ternary it never consulted `title` when a name was present — so every bridge call was answered with `reject_once`. `agy` logged `Tool confirmation ... step 2 (type=*gemini_coder_go_proto.Step_Generic approved=false)` and the model reported `permission check failed for mcp "bridge/ctx_execute": user denied permission`, which is what a user saw when asked to inspect a directory outside the sandbox (`SANDBOX_CWD` is `/tmp/agy-gateway-sandbox`, so all project work goes through the bridge). Proof of the defect: the same request pre-fix returned `finish_reason: "stop"` with empty content, and the loopback server's `tools/call` counter stayed at zero — the call never reached it. The gate now accepts the verified bridge identity from `rawInput` (`ServerName` must equal the shared `MCP_BRIDGE_SERVER_NAME`, `ToolName` non-empty), keeps the legacy `mcp_bridge_*` name/title path for older `agy`, and still denies a bare `call_mcp_tool` with no identity and any foreign `ServerName`. Verified after the fix: the same request returns `finish_reason: "tool_calls"` for `ctx_execute {"code":"pwd"}` and the resumed turn answers; an external-directory inspection of `/media/shukoi/DATA/img/soccer` completes end to end; built-in file tools still answer "not permitted to invoke built-in filesystem tools".

## [4.0.24] - 2026-12-08

### Fixed
- **`.env` Is Loaded By Any Interpreter Now (`dotenv`), Not Only Bun:** `pnpm run build && pm2 start dist/index.js` (no `--interpreter`) does **not** load `.env`. Verified: `node dist/index.js` → `port: 8787` (schema default), `bun dist/index.js` → `port: 8182` (`.env`), and a controlled probe printed `process.env.PORT = <unset>` under Node while Bun saw `9311`. The project depended on no `dotenv`, so nothing read the file under Node. That is not cosmetic: an unloaded `GATEWAY_API_KEY` makes `if (config.GATEWAY_API_KEY)` false, which **silently disables authentication** — verified now fixed by requesting `/v1/models` without a token under Node and getting `401`. `src/index.ts` now calls `dotenv.config({ override: true, quiet: true })` before `loadConfig()` (API checked against the installed `dotenv@18.0.10` types). `override: true` is deliberate: the file is the operator's intent, so it beats a stale variable a process manager restored from an old dump (`LOG_LEVEL=debug` from PM2's dump while the file said `error`). The divergence is reported at startup as `overridden: [...]` so an exported variable is never discarded silently. Verified: with `PORT=9555` exported, both `node` and `bun` still served on `8182`.
- **`LOG_LEVEL` (And Any `.env` Value) Can No Longer Be Silently Overridden:** `.env` said `LOG_LEVEL=error` yet the service kept logging at `debug`. The cause is ordering, not parsing: Bun autoloads `.env` with first-wins semantics, so any variable already present in the environment keeps its value and the file is ignored for that key. PM2 had restored `LOG_LEVEL=debug` from a stale dump, so the file looked authoritative while the process used `debug`; the same dump shadowed `COMPACTION_THRESHOLD` (`0.70`) and an unexpanded `AGY_PROFILE_DIR`. `.env` cannot simply win unconditionally — an orchestrator that sets a variable on purpose must still be able to — so the divergence is now reported at startup (`shadowed: [...]` warning naming the exact keys, from `src/env-audit.ts`) instead of staying silent. Verified: with `LOG_LEVEL=error` a served turn writes **zero** log lines (previously 146 debug lines per request burst), and the warning names `PORT`/`LOG_LEVEL` when they disagree.
- **Impossible `prompt_tokens` No Longer Reaches Clients or `/metrics`:** traced live in Hermes session `local-4e434837` (`gemini-4-hydrogen`): a single `tool_resume` turn answered with `prompt_tokens: 1,627,658` (`cached_tokens: 1,493,304`) on a model whose own `usage_update` read `used: 129,175 / size: 1,048,576`, while the largest message in that 167-message request was 54,225 characters. The prefix sum of the preceding turns in the same worker (52,825 → 128,116 over 15 distinct prefixes) is 1,515,001, i.e. the figure is the session's cumulative cache volume, not one prompt; a controlled 3-turn probe on the same build reported `cached_tokens` 1804 → 1886 (never a growing total), so the field is per-request and only that turn was abnormal. `agy` samples 4 of these routes while the gateway only answers the first flush, and each sample carried the same number into the client's `usage` and the metrics counters. New `clampUsageToContext()` bounds any report above the window to the worker's own per-request tracker (falling back to the window when unknown), preserves the cached/uncached split proportionally, leaves `completion_tokens` alone, and itemises the overflow as `prompt_tokens_details.impossible_tokens` instead of silently discarding it. Normal turns are byte-identical (verified live: 3,855 / 3,937 / 4,020 prompt tokens, `/metrics` totals = their exact sum).

## [4.0.22] - 2026-12-07

### Changed
- **`EXPOSE_DEBUG_HEADERS` Now Defaults Off, And The Docs Match The Schema:** auditing `.env.example`, `.env` and `README.md` against `src/config.ts` found perfect key parity (42/42/42) but one unsafe default: `EXPOSE_DEBUG_HEADERS` shipped enabled, so a stock deployment emitted `X-Agy-Route`, which tells any caller whether their request was a cache hit or a cold replay — server-side internals rather than API surface. It now defaults to `false` with the rationale recorded; the integration suite that asserts on that header opts in explicitly instead of the default carrying it. Schema defaults and `.env.example` values are now identical for every key, verified programmatically.
- **No Configuration Value Can Abort Startup Any More:** everything that ran at boot was audited for "does a wrong value kill the process?". Three did, and all three traded a degraded feature for a dead gateway — a peer deployment copying an old `.env` would simply fail to start. `AGY_HTTP_PROXY` rejected a non-URL; an unparseable value is now dropped (direct egress). `AGY_BIN_ARGS` rejected `--dangerously-skip-permissions`; the flag is now stripped and every other argument kept, so the permission gate stays closed without a boot failure. `ANTHROPIC_MODEL_ALIASES` threw on malformed JSON; it now falls back to no aliases, since it only affects name resolution. The `STANDBY_POOL_SIZE <= MAX_TOTAL_WORKERS` check is gone outright: `replenishStandby` already stops at `MAX_TOTAL_WORKERS`, so a larger standby pool just means "use every slot". Numeric bounds that protect real arithmetic (port range, worker counts, byte limits, timeout floors) still fail fast — those are contract violations, not typos.
- **`TOOL_BATCH_WINDOW_MS` Is Gone — Replaced By A Drain, Not A Number:** auditing it showed it was never a latency knob: the route answers the first flush of a turn and drops every later one, so this window is what merges a parallel fan-out into one turn. Measured on `ReverseMcpBridge` with 3 parallel calls: with no window, 3 flushes carry 1 call each and only 1 of 3 reaches the client; a fixed 25 ms window also split a fan-out staggered 20 ms apart (2 of 3 delivered). A configured value could therefore silently discard two thirds of every parallel tool turn. The fixed window is replaced by a drain: each pending `tools/call` pushes the deadline forward, so the batch flushes only once the fan-out has actually stopped (`SETTLE_MS = 50` in `src/mcp/protocol.ts`, not configurable). Verified: 3 parallel calls now coalesce into 1 flush at stagger 0, 20 and 40 ms (all previously broken except exact simultaneity), and a live turn with 21 tools still returns a real `shell` tool call.
- **Safety Gates Can No Longer Be Configured Away:** audited all 44 `.env` keys for values that silently re-enable a fixed bug rather than tuning a deployment. Three did. `AGY_BIN_ARGS` accepted `--dangerously-skip-permissions`, which `agy` documents as *"auto-approving all tool permissions"* and which therefore discards the gateway's own permission gate (`evaluatePermissionRequest` allows only `mcp_bridge_*` tools) — it is now rejected at parse time. `SUMMARIZE_WITHOUT_TOOLS` only ever toggled the compaction fix off, so the flag is gone and the behaviour is unconditional. `SUSPENDED_SLOT_TTL_MS` could be set below `TOOL_BATCH_WINDOW_MS`, evicting a parked worker before its tool batch could flush; a cross-field check now rejects it. Verified: `AGY_BIN_ARGS=acp` (no bypass) still returns a real tool call in a live turn, so the flag was never needed for the MCP bridge.
- **Schema Defaults And `.env.example` Had Drifted:** 15 keys disagreed (e.g. `STANDBY_POOL_SIZE` 2 vs 8, `MAX_TOTAL_WORKERS` 12 vs 8, `PROMPT_TIMEOUT_MS` 600 s vs 2 h, `COMPACTION_THRESHOLD` 0.85 vs 0.70, `DEFAULT_THOUGHT_LEVEL` medium vs low). A deployment without a `.env` silently ran the schema values, so half a tuning could be lost with no error. `src/config.ts` now defaults to the documented production values.

### Fixed
- **The Real Question Is No Longer Cut Off By Oversized History:** `agy` silently truncates an oversized prompt and then answers "your message was truncated … resend it" instead of doing the task. Measured on two independent payloads, it cut at `prompt_tokens: 72308` and `74175`, so the limit is tokens while every gateway guard was in characters. The concrete casualty: OpenCode sends each tool-catalog/skill change as one `user` message of **130,680 chars**; with the real question after it, the question never reached the model and it answered about an unrelated previous workflow (session `ses_dbf62a2acffeb3ZDX7jsTCEY4U`, 13:35:25 — reasoning: *"the current context lacks an explicit user request"*). A 402-char question behind a 130,680-char notice reproduced it deterministically, and the same request with the notice replaced by a one-line placeholder answered correctly. Every route and every client funnels into `Worker.sendPrompt`, so the guard lives there: the prompt is measured with the already-present `gpt-tokenizer` (which undercounts `agy` by up to 25 %, measured) and anything above a fixed 40,000-token ceiling has the middle of its oversized blocks elided with an in-band marker, keeping both the head and the tail of the live instruction, then re-measured until it fits. That ceiling is a protocol constant, deliberately not an env var, so no deployment can silently restore the truncation. Verified end to end at thought level `low`: the same 130,680-char catalog followed by a 50-char question now returns the exact requested token (`ZULU-9c1f`) instead of a truncation complaint.
- **Compaction Turns No Longer Die With "Compaction produced no summary":** OpenCode's `/compact` sends a summarise prompt that literally says "Do not continue the task or call tools" while still attaching its full tool set. On a 1,039-message tool-heavy history the model followed the dominant pattern and answered with a `shell` call — `finish_reason: "tool_calls"`, 0 output tokens — so the client reported no summary and the session could never be compacted (reproduced with the real CLI on `ses_db4363210ffemvwjgI23ZbxTvD`). The gateway now withdraws the tools for such a turn (`SUMMARIZE_WITHOUT_TOOLS`, default `true`), so `agy` has nothing to call. Withdrawing alone was not enough: the model then answered "I cannot continue without tools", so the instruction is also relocated from the final user turn into the system prompt with a one-line user nudge, which makes it emit the client's required section headings. Verified end to end on the failing session at thought level `low`: the compaction row is now `status: completed` (2,452 chars, all 10 template headings, `input 53,190 / output 773`), where every earlier attempt was `failed`.
- **`agy` Executor Failures Are No Longer Delivered As Empty Successes:** A turn that `agy` cannot build answers with content `⚠ failed to construct executor: tool name conflict: multiple tools resolved with name "mcp_bridge_grep"` and 0 billed tokens; the gateway passed that through as a `200` with empty content, so the client stored it as the assistant reply. It is now recognised as an upstream failure banner (the same path that reports `RESOURCE_EXHAUSTED (code 429)`), and the `incoming request shape` log records `toolChoice` and `stream` so a "no summary" failure is diagnosable from the log alone.
- **Release Workflow Is Now Idempotent:** Release state is derived from the repository and the registry (newest `v*` tag, `npm view agy-gateway version`, and whether the current version is already tagged) instead of `package.json` alone. A run that dies after `chore(release): vX` — GitHub's `remote unpack failed: index-pack failed` on the tag push did exactly that — no longer treats `vX` as pending, pushes a duplicate bump, and fails with a non-fast-forward. The bump commit now rebases onto `origin/main` and retries, the tag push and tag creation retry, and the GitHub release and npm publish skip when that version already exists.

## [4.0.21] - 2026-12-07

### Changed
- **Production-Tuned Defaults For Coding Agents:** Shipped `.env.example` now sizes the pool and timeouts for long agentic work instead of the old short-turn values: `STANDBY_POOL_SIZE=8` and `MAX_TOTAL_WORKERS=8` (matched, so a parallel burst is served from warm workers — measured 8/8 concurrent requests `200` in ~5 s on a 4-core/16 GB box at ~260 MB per `agy` child), `WARM_SESSION_TTL_MS=3600000`, `SUSPENDED_TOOL_TIMEOUT_MS=3600000`, `SUSPENDED_SLOT_TTL_MS=900000`, `PROMPT_TIMEOUT_MS=7200000`, `COMPACT_TIMEOUT_MS=1200000`, `COMPACTION_THRESHOLD=0.70`, `SESSION_RESUME_TIMEOUT_MS=15000`, `SESSION_INDEX_MAX_ENTRIES=256`, and longer teardown/image/catalog timeouts. Verified live at thought level `low`: with all 8 slots parked by tool turns, a plain request still answered `200` in 3.7 s.

## [4.0.20] - 2026-12-07

### Fixed
- **Pool Refused Requests While Every Slot Was Parked:** A tool-heavy client parks a worker on *every* step, so with `MAX_TOTAL_WORKERS=2` both slots sat in `SUSPENDED_ON_TOOL` and any later request got `503 {"code":"server_overloaded"}` for the full 120 s slot TTL — including the summary request that would have shrunk the session, which is why a 515-step OpenCode session ended in `compaction.failed: "Compaction produced no summary"` even though the upstream compaction itself was healthy (verified: `/compact` on a 73 k-token session returns a summary in ~3 s). A parked suspension older than the batch window is now evictable, so the pool serves the request in front of it; a worker that is actually generating is never sacrificed. Verified live at thought level `low`: with every slot parked, a plain request and a tool-heavy conversation followed by a summary both returned `200` in 3–5 s instead of `503`.

## [4.0.19] - 2026-12-07

### Fixed
- **Usage Lost On Tool Turns:** A turn that ended in a tool call was answered as soon as the MCP batch flushed, which is *before* the ACP `session/prompt` response that carries usage. Every such step therefore reported zero tokens. Measured on an OpenCode `oc-agy` session (`ses_db4363210ffemvwjgI23ZbxTvD`, "Perbaikan hr-ai sesuai docs"): **515 of 515** assistant steps were stored with `tokens: {input: 0, output: 0, reasoning: 0, cache: 0}`, so the client's context meter read zero for the whole session. Tool turns now report the worker's latest sample, falling back to the live `usage_update` context counter for the very first step (verified live at thought level `low`: tool steps reported `prompt_tokens` 4373 and 4452 instead of 0).
- **No Compaction On Tool-Heavy Sessions:** Compaction was only considered after a plain-text turn, so a session whose turns all end in `tool_calls` never compacted, grew without bound, and then failed in the client's own compaction with `compaction.failed: "Compaction produced no summary"` — the terminal state of the session above. The threshold check now also runs on the tool path (safe while suspended, since `compact()` refuses an in-flight prompt).

## [4.0.18] - 2026-12-06

### Fixed
- **Suspended Workers Starving the Pool:** A turn answered with `finish_reason: "tool_calls"` leaves its worker parked in `SUSPENDED_ON_TOOL` awaiting a tool result. When the caller never returned one, the worker kept its slot forever: `evictLruIdle()` and `reapExpiredIdle()` only considered `IDLE`. Observed live with `MAX_TOTAL_WORKERS=2` — `healthz` reported `total: 2, standby: 0, idle: 0, suspended: 2` and every subsequent request got `503 {"code":"server_overloaded"}`, which ended OpenCode session `ses_db4631114f…` as a failed turn, while `agy usage` showed the quota untouched. Expired suspensions are now evictable and reaped, a tool timeout destroys its worker immediately, and a new `SUSPENDED_SLOT_TTL_MS` (default `120000`) bounds how long a parked worker may hold a slot, independently of the long MCP patience in `SUSPENDED_TOOL_TIMEOUT_MS`. Verified live: `suspended: 2 → 0` automatically at the TTL with no restart, and the next request returned `200`.

## [4.0.17] - 2026-12-06

### Fixed
- **Caller System Prompt Transport:** The caller's system prompt was forwarded through ACP `_meta.antigravity.systemPrompt.append`. Verified live on `agy` 1.5.25 that this channel rejects ordinary Hermes prompt text with `RESOURCE_EXHAUSTED (code 429)` after 8 retries (~150 s), while the identical text sent as `session/prompt` content answers in ~4 s — one confirmed trigger is an HTML comment (`<!-- End Hermes runtime environment -->`), and quota stayed at 97 % throughout, so it was never a quota limit. Caller system text now travels as a labelled leading prompt block on every route (cold, warm, resume), and `_meta` carries only the gateway's own runtime directives. This is the fix for the recurring `⚠ RESOURCE_EXHAUSTED (code 429)` failures in long Hermes sessions.

## [4.0.16] - 2026-12-06

### Fixed
- **Upstream Failure Banner:** `agy` reports a failed upstream request as assistant **content** (`end_turn\n⚠ %s\n`, verified in the 1.5.25 binary), not as an ACP error, so a `RESOURCE_EXHAUSTED (code 429)` reached clients as a normal 200 answer that Hermes stored as the reply and re-sent forever. The banner is now recognised before it is streamed and mapped to `429 rate_limit_exceeded`. Stream headers are deferred until the first byte, so the status is still honest, and a failure after the stream started is delivered as an in-stream `error` event instead of a silently truncated `200`.

## [4.0.15] - 2026-12-06

### Fixed
- **Empty Upstream Turns:** When `agy` exhausted its retries on an upstream `RESOURCE_EXHAUSTED` it resolved `session/prompt` with `stopReason: "end_turn"`, no chunks and no usage, so the gateway answered HTTP 200 with zero tokens and clients retried the "successful" empty turn forever. Both `/v1/chat/completions` and `/v1/messages` now reject a turn that produced no content, no reasoning, no tool calls **and** billed no tokens, returning `429 rate_limit_exceeded` instead. A turn that billed any token, or returned visible output, is still accepted.
- **Worker Cap Under Concurrency:** `claimStandbyOrSpawn()` checked `MAX_TOTAL_WORKERS`, awaited eviction/`initialize()` and only then registered the slot, while `destroyWorker()` released the entry before the child process exited. Concurrent claims could therefore each observe the same free capacity (measured live: 21 `agy acp` children against a bound of 12). Capacity decisions are now serialized and in-flight claims are counted against the cap.

## [4.0.14] - 2026-12-04

### Added
- **npm Package & CLI Bin:** Configured `package.json` (`bin`, `files`, `prepublishOnly`, `keywords`, `license`, `description`, `repository`) and added a `#!/usr/bin/env node` shebang to `src/index.ts` so `agy-gateway` can be installed and run via `npm` / `npx`.
- **Automated npm Publish:** Extended `.github/workflows/release.yml` to run `pnpm run build` and `pnpm publish --no-git-checks` after creating the GitHub release tag.
- **Documentation:** Added npm installation and usage instructions to `README.md`.

## [4.0.12] - 2026-12-04

### Added
- **Isolated `agy` Profile:** Every worker now spawns `agy` against a dedicated profile (`AGY_PROFILE_DIR`, default `~/.agy-gateway/profile`) with a minimal agent (`AGY_PROFILE_AGENT`, default `zed`). `agy` loads its bundled `GEMINI.md`, skills and plugins into every request prompt; the isolated profile keeps them out. Measured on `agy` 1.5.23: **16.4k → 3.9k prompt tokens** (~76% reduction) for the same request.
- **Startup Bootstrap:** The profile is created automatically on first start (`<AGY_PROFILE_DIR>/agents/<agent>.md`), so a fresh clone needs no manual setup and no `postinstall` script. An existing agent file is never overwritten, so operator edits survive upgrades.
- **Regression Tests:** `tests/unit/profile.test.ts` (9 tests) covers home expansion across separators, idempotent flag injection, and non-overwriting profile creation.

### Changed
- **Portable Profile Config:** `--gemini-dir` / `--agent` are no longer pinned in `AGY_BIN_ARGS`. The path is resolved at runtime from `AGY_PROFILE_DIR`, so the same `.env` works on Linux, macOS and Windows. Flags already present in `AGY_BIN_ARGS` are never duplicated.

### Notes
- `--agent` and `--gemini-dir` are spawn-time flags only: `_meta.antigravity.agent*`, `--include-default-customizations=false` and `disable_default_customizations` were all verified to be **silently ignored** over ACP on `agy` 1.5.23, so per-session agent selection is not possible.
- An unknown agent name does not error; `agy` falls back to its full default prompt, which is why the profile file is written before the first spawn.

## [4.0.11] - 2026-12-04

### Fixed
- **Model Discovery:** `/v1/models` advertised a single legacy alias (`gemini-4-hydrogen`) because the registry only parsed `configOptions.model.options`, ignoring the authoritative `session/new.result.models.availableModels` list (verified stable across repeated runs: four hydrogen effort variants). The registry now reads that list and collapses effort variants onto their base model. This also removes the cold-start flakiness where the endpoint could return an empty list.
- **Effort-Suffixed IDs:** `agy` lists each effort level as its own model id but `session/set_config_option(model)` silently normalizes a `-low|-medium|-high|-xhigh` suffix back to the base id and drops the level (verified via direct ACP). The gateway now splits the suffix into `model` + `thought_level`, so `gemini-4-hydrogen-low` actually runs at low effort. An explicit `reasoning_effort` takes precedence over the suffix.

### Changed
- **Model Response Shape:** `/v1/models` and `/v1/models/:id` no longer wrap the `models.dev` record under `x_agy`. All verified metadata (`family`, `reasoning_options`, `limit`, `cost`, `modalities`, `release_date`, …) is flattened to the top level, with `id`/`object`/`created`/`owned_by` overlaid for OpenAI and `type`/`display_name`/`created_at`/`capabilities`/`max_input_tokens` for Anthropic.

## [4.0.10] - 2026-12-02

### Fixed
- **Compaction Summary:** `buildColdPromptBlocks` and `buildResumeDeltaBlocks` buried the final user instruction inside `<conversation_transcript>`, causing the model to narrate the transcript instead of acting on it. OpenCode's `/compact` then received tool-only/empty replies and reported "Compaction produced no summary". The instruction is now sent as a real prompt block; history is flattened separately. Verified live: compaction-shaped requests now return real summaries (`finish=stop`, no tool calls).
- **Compaction False Positive:** `compact()` returned `true` for any resolved `session/prompt`, including the verified refusal "Nothing to compact yet — this is the start of the conversation." Now captures the `/compact` reply and only reports success when the agent actually summarized; `suppressUpdates` flag (which hid the reply) removed. Callers in both routes destroy the worker on failure.
- **Context Usage Visibility:** Added `usage_update` debug logging so the compaction threshold trigger is observable in production.

### Added
- **Regression Tests:** `tests/unit/flatten-cold-prompt.test.ts` (4 tests) covers cold/resume instruction separation; `tests/unit/models-and-compact.test.ts` adds test for `compact()` refusal detection.

## [4.0.9] - 2026-12-02

### Fixed
- **Tool Resume Route:** `tool_resume` was never selected because OpenCode appends a metadata-only `<system-update>` user message after tool results. Replaced contiguous-tail extraction with `extractToolTurn()` which skips metadata-only user suffixes (OpenCode `<system-update>`, Cline `<environment_details>`, Claude Code `<system-reminder>`) and preserves them on resume. Verified live: `tool_resume` now fires with `cached>0`.
- **System Prompt Drift:** The context-mode plugin injects a `ctx_resume` hint line on turn 1 only, changing `configHash` and forcing every conversation to `cold_fallback` on turn 2. System is now excluded from `configHash` and enforced as a compatibility gate via `systemLineHashesOf` + line-subsequence matching (bounded insert/remove tolerance ≤16 lines; edits/reorders rejected). Verified live: insertion drift → `warm_hit` on turn 2; edit drift → `cold_fallback` with new instruction honored.

### Changed
- **Session Identity:** Unified `warm_hit` and `session_resume` behind a single prefix-proof `SessionIndex`; exact-hash identity (`parentHash`, `committedHash`, `activeByHash`) removed entirely.
- **Canonicalization:** Assistant text excluded from hashing (clients rewrite echoed text); metadata-only user messages hash as constant marker; tool-call identity unchanged.

## [4.0.8] - 2026-12-02

### Added
- **Optional HTTP Proxy:** `AGY_HTTP_PROXY` / `AGY_NO_PROXY`. When set, only the spawned `agy` subprocess receives `HTTP_PROXY`/`HTTPS_PROXY`/`ALL_PROXY` (plus lowercase variants) and `NO_PROXY`, so every upstream call made by `agy acp` traverses the proxy while the gateway's own fetches stay direct. Empty value (default) is byte-identical to previous behaviour.

## [4.0.7] - 2026-12-02

### Added
- **Session Resume:** New `session_resume` route (Route 3) — when a warm hash misses but a committed session's history is a strict per-message prefix of the request, resumes the ACP session (`session/resume`) and sends only trailing messages. Eliminates full-history replay on history edits and cross-process continuity. Verified against `agy` 1.5.21: 6-turn/59.7k-char history cold replay `42,246` full-price tokens → resume `~2.3k` full + `~42–44k` provider-cached.
- **Metrics Endpoint:** `GET /metrics` exposes route mix (`tool_resume`, `warm_hit`, `session_resume`, `cold_fallback`), resume success/failure counters with typed reasons, cumulative token totals (full vs cached), and session-index gauge.
- **Resumable Session Index:** Bounded `SessionIndex` keyed by `(configHash, firstFingerprint)`, storing per-message SHA-256 fingerprints with LRU eviction (`SESSION_INDEX_MAX_ENTRIES`, `SESSION_INDEX_MAX_BYTES`) and single-owner lease invariant.

### Changed
- **Stream Guard:** `applyTokenLimit` now uses `gpt-tokenizer` incremental counter (`createIncrementalCounter`) instead of O(n²) full re-encode per chunk. Exact token accounting verified against `encode()` reference under randomized chunking.
- **Model Endpoints:** `/v1/models` and `/v1/models/:id` now return strict OpenAI/Anthropic schema; matched `models.dev` records are attached as `x_agy` extension metadata instead of replacing the model object.
- **Canonicalization:** Removed unused `fullHash` computation; tool arguments no longer re-canonicalized in hash path (stored canonical value reused).
- **Worker Lifecycle:** `process.on("exit")` hook `SIGKILL`s all tracked `agy` process groups, ensuring zero orphaned processes on hard crash.
- **Configuration:** Added `SESSION_REUSE_ENABLED`, `SESSION_RESUME_TIMEOUT_MS`, `SESSION_INDEX_MAX_ENTRIES`, `SESSION_INDEX_MAX_BYTES`, `SESSION_RESUME_MIN_DELTA_MESSAGES`, `EXPOSE_METRICS_ENDPOINT`.

### Fixed
- **Route 3 Single-Owner:** Committed session now detached from both `activeByHash` (warm map) and resume index on resume claim, preventing two processes from driving the same ACP session id.
- **Resume Gate:** Session index registration gated on `worker.resumeSupported`; agents not advertising `sessionCapabilities.resume` never cause spawn-then-destroy cycles.
- **Concurrency:** Parallel identical requests correctly yield one `warm_hit` + N `cold_fallback` with distinct workers (verified under load).

## [4.0.6] - 2026-12-02

### Added
- **Model Catalog:** Added `models.dev` catalog enrichment (`MODELS_DEV_CATALOG_*`) with startup warmup, single-flight fetch, bounded timeout, TTL cache, and stale-cache fallback.
- **Model Endpoints:** `GET /v1/models` and `GET /v1/models/:id` now use an ACP-first flow: models advertised by `agy acp` are mapped to their `models.dev` entry and returned verbatim when matched; unmatched models fall back to the standard OpenAI `Model` / Anthropic `ModelInfo` schema.

### Changed
- **Startup:** The HTTP server now waits (bounded) for the initial ACP model-registry probe and catalog warmup before listening, so a cold first request returns complete model data.
- **Configuration:** Documented `MODELS_DEV_CATALOG_ENABLED`, `MODELS_DEV_CATALOG_URL`, `MODELS_DEV_CATALOG_TIMEOUT_MS`, and `MODELS_DEV_CATALOG_TTL_MS` in `.env.example` and `README.md`.
- **Compatibility:** Matched entries on `/v1/models` now use the `models.dev` object shape instead of the strict OpenAI/Anthropic model shape; clients that validate those schemas strictly may need the fallback behavior for unmatched models.

## [4.0.5] - 2026-12-02

### Added
- **E2E Coverage:** Added live scenario G for OpenAI (`e2e/openai/g-compact.test.ts`) and Anthropic (`e2e/anthropic/g-compact.test.ts`), covering warm-session reuse under a lowered `COMPACTION_THRESHOLD`; `startDevGateway()` now accepts per-suite env overrides instead of duplicating spawn logic.

### Changed
- **Changelog:** Backfilled the `4.0.1`–`4.0.4` release history from git log and aligned entries with the automated release tags.

## [4.0.4] - 2026-12-02

### Fixed
- **Compaction:** `usage_update` and `config_option_update` are applied even while session updates are suppressed, so post-compaction context usage is recorded and the threshold cannot stay stuck; `compact()` now restores the worker to `IDLE`.
- **Worker Lifecycle:** Concurrent `sendPrompt()` calls are rejected; process `exit` clears the active sink; teardown terminates the detached process group with configurable `SESSION_CLOSE_TIMEOUT_MS` / `WORKER_SIGKILL_GRACE_MS`.
- **Worker Pool:** Fixed `replenishStandby()` races, `modelsProbed` retry-on-failure, atomic reaper eviction, and `shutdown()` draining of in-flight standby initialization.
- **HTTP Security:** Added a `MAX_REQUEST_BODY_BYTES` limit returning `413 payload_too_large`; secret comparison is now constant-time via HMAC-SHA256 + `timingSafeEqual`, shared by HTTP auth and the Reverse-MCP bridge.
- **Streaming:** Terminal `stop` / `length` from the stream guard now takes precedence over tool-call suspension; compaction division is guarded against `contextSize === 0`.
- **Usage Accounting:** Anthropic `input_tokens` excludes cached tokens (`prompt_tokens - cached_tokens`, clamped at 0).
- **Canonicalization:** Assistant tool-call arguments are canonicalized before prefix hashing; non-JSON arguments are trimmed to keep warm-worker reuse stable.
- **Model Metadata:** OpenAI extras moved under `x_agy`; Anthropic models expose `max_input_tokens` and `capabilities.effort`; `GET /v1/models/:id` resolves model aliases.

### Changed
- **Defaults:** `WARM_SESSION_TTL_MS` 5m→15m, `SUSPENDED_TOOL_TIMEOUT_MS` 2m→5m, `PROMPT_TIMEOUT_MS` 5m→10m, `COMPACT_TIMEOUT_MS` 30s→60s for long-running coding agents; added `MAX_REQUEST_BODY_BYTES`, `SESSION_CLOSE_TIMEOUT_MS`, and `WORKER_SIGKILL_GRACE_MS` to `.env.example` and the README.
- **Dependencies:** Removed the unused `hono` dependency.

## [4.0.3] - 2026-12-02

### Changed
- **Documentation:** Restructured `docs/zed_agy_acp.md` with valid ATX Markdown headings and `json` fenced code blocks.

## [4.0.2] - 2026-12-02

### Added
- **Configuration:** Tracked the `.env.example` template in version control.

## [4.0.1] - 2026-12-02

### Changed
- **Documentation:** Added a PM2 + Bun production deployment one-liner to `README.md`.

## [4.0.0] - 2026-12-02

### Added
- **Full TypeScript Rewrite:** Complete rewrite of the Go gateway in strict TypeScript (`NodeNext`, Node.js >= 22) with Zod-validated environment configuration (`src/config.ts`) and Pino structured logging (`src/utils/logger.ts`).
- **Pattern C Architecture:** Stateless OpenAI-compatible HTTP/SSE surface (`POST /v1/chat/completions`, `GET /v1/models`, `GET /v1/models/:model`, `GET /healthz`) and Anthropic Messages API (`POST /v1/messages`, `anthropic-version` shape switching) backed by a two-tier `agy acp` worker pool (`src/acp/pool.ts`, `src/acp/worker.ts`).
- **Deterministic Canonicalization & Hashing:** JCS-style key-sorted SHA-256 `configHash`, `parentHash`, and `fullHash` (`src/canonical/hash.ts`, `src/canonical/normalize.ts`), plus XML transcript flattening (`src/canonical/flatten.ts`) for cold fallback.
- **Reverse-MCP Tool Bridge:** Loopback HTTP MCP server (`127.0.0.1:0`) with per-worker 256-bit secrets, `Origin` validation, micro-batching, `toolSummary` stripping, and Route 1 tool-result resumption (`src/mcp/server.ts`, `src/mcp/bridge.ts`).
- **Security & Guardrails:**
  - Permission gate allowing `mcp_bridge_*` only and denying built-in tools (`src/acp/permission.ts`).
  - DNS-resolved SSRF protection for remote `image_url` payloads (`src/utils/ssrf.ts`).
  - Sliding-window `stop` sequence detector and `max_tokens` / `max_completion_tokens` guard (`src/http/streaming/stream-guard.ts`).
  - Slash-command escaping (`\u200B/`) and `AbortController` propagation to `session/cancel`.
- **Tooling & Tests:** Biome linting/formatting (`biome.json`), strict TypeScript (`tsconfig.json`), and Vitest unit/integration suite (`tests/unit/*`, `tests/integration/gateway-http.test.ts`).

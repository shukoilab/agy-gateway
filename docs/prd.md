# Product Requirements Document (PRD): OpenAI-Compatible Stateless Gateway for Antigravity ACP (`agy acp`)

**Document Status:** Final — Ready for Phase 0 Probes & MVP 1 Implementation  
**Target Audience:** AI Coding Agents & Systems Engineers  
**Architecture Pattern:** Pattern C — *Stateless API Surface + Ephemeral Warm Cache + Stateless Cold Fallback*  
**MVP 1 Scope:** OpenAI-Compatible HTTP/SSE Endpoints (`/v1/chat/completions`, `/v1/models`, `/healthz`)  
**Runtime Stack:** Node.js (v22+ LTS), TypeScript (ESM, strict mode), `@agentclientprotocol/sdk/unstable`  

---

## 1. Executive Summary & Architectural Thesis

### 1.1 Problem Statement
We want to expose the local **Google Antigravity CLI ACP server** (`/home/shukoi/.local/bin/agy acp`, verified version `1.5.18`) as a drop-in, **stateless OpenAI-compatible HTTP API** (`/v1/chat/completions`, `/v1/models`) usable by standard OpenAI SDKs and agentic coding clients (e.g., OpenCode, Cline, Roo Code, LangChain, `openai` npm/pip packages).

### 1.2 Fundamental Paradigm Impedance Mismatch
1. **OpenAI Chat Completions API** is **stateless and client-driven**:
   - The client sends the full `messages[]` array and `tools[]` schema on every HTTP request.
   - When the model invokes tools, the server **must halt generation**, emit `finish_reason: "tool_calls"`, and yield execution control back to the client.
2. **Antigravity ACP (`agy acp` v1.5.18)** is **stateful and server-driven**:
   - `agy` maintains conversation state in memory and disk (`sessionId`, `~/.gemini/antigravity-cli/brain/<sessionId>`).
   - `agy` injects its own base system prompt and built-in tools (`read_file`, `write_file`, `run_command`, `browser`) and executes multi-step tool loops internally until `stopReason: "end_turn"`.
   - Cold-starting a fresh `agy acp` session incurs **~4.13 seconds** of fixed overhead before token generation begins (`288.3 ms` `initialize` + `3,844.4 ms` `session/new`).

### 1.3 Solution: Pattern C (Hybrid Stateless-Surface / Warm-Cache / Cold-Fallback)
- **100% Stateless External Contract:** HTTP clients never manage ACP `sessionId`s. They send standard OpenAI `messages[]` and `tools[]`.
- **Fast Path (Warm Cache & Reverse-MCP Resume):** The gateway maintains a bounded two-tier pool of `agy acp` subprocesses indexed by deterministic SHA-256 conversation prefix hashes and pending `tool_call_id`s. Linear multi-turn chats and client-side tool loops hit warm workers with **0 ms handshake overhead**, native prompt caching (`cachedReadTokens`), and native in-process tool-turn resumption via a loopback **Reverse-MCP Tool Bridge**.
- **Resilience Path (Stateless Cold Fallback):** Whenever a request misses the warm cache (first turn, history edit/rewind, parallel branch, evicted worker, crashed process, or expired tool hold), the gateway transparently claims a pre-initialized standby worker, creates a session, flattens `messages[]` into a structured XML transcript, and completes the turn without erroring.

### 1.4 Explicit Honesty on Fidelity Limits
100% behavioral equivalence with OpenAI's raw inference API is **physically impossible** over `agy acp` v1.5.18. This gateway achieves **100% OpenAI HTTP/SSE wire-format compliance** and **high functional parity (~92–95%)**, while explicitly acknowledging hard upstream constraints (no `temperature`/`top_p`/`seed`/`logprobs`, ~17.5k token base prompt injected by `agy`, no token-level grammar masking). See **Section 3 (Empirical Evidence)** and **Section 4 (Unverified Assumptions & Phase 0 Probes)**.

---

## 2. Scope & Non-Goals (MVP 1)

### 2.1 In Scope (MVP 1)
- `POST /v1/chat/completions` — Streaming (`stream: true`, SSE `chat.completion.chunk`) and non-streaming (`stream: false`, `chat.completion`).
- `GET /v1/models` — Dynamically backed by live `configOptions` advertised by `agy acp`.
- `GET /healthz` — Process pool, standby readiness, and `agy` binary/auth liveness status.
- Client-side function/tool calling (`tools[]`, `tool_choice`, `role: "tool"`) via Loopback Reverse-MCP Tool Bridge + built-in tool isolation.
- Reasoning/thinking support (`reasoning_effort` mapped to `thought_level`; `agent_thought_chunk` mapped to `delta.reasoning_content` / `message.reasoning_content`).
- Multimodal image input (`image_url` Data-URI and HTTP/HTTPS download -> base64 ACP `image` block).
- Exact usage accounting (`prompt_tokens`, `completion_tokens`, `total_tokens`, `prompt_tokens_details.cached_tokens`, `completion_tokens_details.reasoning_tokens`, `stream_options.include_usage`).
- Client abort propagation (`HTTP close` -> `session/cancel`).
- Gateway-side `stop` sequence and `max_tokens` / `max_completion_tokens` stream enforcement.
- Automatic background `/compact` context-window management.
- Optional bearer token authentication for gateway ingress.

### 2.2 Out of Scope (Non-Goals for MVP 1)
- Anthropic Messages API (`/v1/messages`) — Deferred to MVP 2.
- OpenAI Responses API (`/v1/responses`), Embeddings (`/v1/embeddings`), Audio (`/v1/audio/*`), Images generation, Assistants/Batch APIs.
- Multi-node distributed session routing (Redis/sticky sessions across machines). MVP 1 is a single-host daemon; horizontal scaling works via Pattern C's Cold Fallback at the cost of cache misses.
- Exposing `agy`'s built-in host tools (`read_file`, `write_file`, `run_command`, `browser`) to remote API callers (explicitly forbidden for security).
- Logprobs (`logprobs: true`, `top_logprobs`) and multi-choice generation (`n > 1`) — Must return explicit HTTP `400 invalid_request_error`.

---

## 3. Empirical Ground Truth (Verified from `acp-spy` Intercept & Official Docs)

All facts below are **proven** either by the captured `acp-spy` trace (`#1`–`#173` against `Antigravity ACP Server v1.5.18`) or by official protocol/SDK documentation.

### 3.1 Verified `agy acp` v1.5.18 Wire Characteristics (from Intercept `#1`–`#173`)
| Observation | Trace Evidence | Engineering Implication |
| :--- | :--- | :--- |
| **Protocol Version & Transport** | `#2`–`#3`: `protocolVersion: 1`, newline-delimited JSON-RPC 2.0 over `stdio`. | Must use ACP v1 wire protocol (`@agentclientprotocol/sdk/unstable`), **never** ACP v2. |
| **Handshake & Session Latency** | `#2`->`#3`: `initialize` = `288.3 ms`. `#4`->`#5`: `session/new` = `3,844.4 ms`. | Pre-initialize standby workers to save `~288 ms`; reuse active sessions to save `~3.84 s`. |
| **Config Option Switch Latency** | `#8`->`#9` (`3.0 ms`), `#12`->`#13` (`1.5 ms`), `#118`->`#119` (`2.3 ms`). | `session/set_config_option` is near-instantaneous in-memory. |
| **Cancel Latency & Response** | `#113` (`03:34:06.659`) -> `#114` (`03:34:06.673`): `14 ms`. Result: `{ "stopReason": "cancelled" }` (no `usage` field). | Safe to rely on `session/cancel` for HTTP aborts and `stop`/`max_tokens` cutoffs. Must guard against missing `usage` on cancelled turns. |
| **Non-Standard / Duplicate Fields** | `#3` returns both `loadSession` & `load_session`, `sessionCapabilities` & `session_capabilities`. `#42` `tool_call` includes extra `name` and `args` keys alongside standard `rawInput`. | Never apply strict schema rejection (e.g., Zod `.strict()`) on inbound ACP messages from `agy`. |
| **Base Prompt Overhead** | `#21` (`[CASE-01-text] Reply with exactly: ACK-01`) reports `inputTokens: 17592`. | `agy` unconditionally injects ~17.5k tokens of internal instructions & built-in tool definitions. |
| **Context Window Size** | `#7`, `#20`, `#163`: `usage_update` reports `size: 1048576` (1 Mi tokens). | Track `usage_update.used / usage_update.size` dynamically per session for auto-compaction. |
| **Model & Thinking Option Coupling** | `#5`, `#119`: `gemini-4-hydrogen` supports `thought_level` in `["low", "medium", "high", "xhigh"]`. `#9`, `#132`: `gemini-3.8-flash` drops `"xhigh"`, leaving `["low", "medium", "high"]`. | Gateway MUST dynamically inspect `configOptions` returned by `session/new` and `session/set_config_option` and clamp `reasoning_effort` to the model's live allowed values. |
| **Available Models** | `#5`: `gemini-4-hydrogen`, `gemini-3.8-flash`, `claude-sonnet-4-6`, `claude-opus-4-6-thinking`, `gpt-oss-120b-medium`. | Populate `/v1/models` dynamically from a probed `session/new` response's `configOptions[id="model"].options` rather than hardcoding. |
| **Exact Token Accounting Math** | `#39`: `inputTokens(2144) + cachedReadTokens(15541) + outputTokens(375) = totalTokens(18060)`. `#164`: `inputTokens(25112) + cachedReadTokens(21687) + outputTokens(1613) = totalTokens(48412)` while `thoughtTokens = 861`. | **Proven formula:**<br>• `prompt_tokens = inputTokens + cachedReadTokens`<br>• `prompt_tokens_details.cached_tokens = cachedReadTokens`<br>• `completion_tokens = outputTokens` (`outputTokens` already includes `thoughtTokens`)<br>• `completion_tokens_details.reasoning_tokens = thoughtTokens`<br>• `total_tokens = totalTokens` |
| **Multi-Step Turn Token Aggregation** | `#48` (1 tool call = 2 model calls): `usage_update.used = 18465`, while `result.usage.totalTokens = 36680`. | `session/prompt` `result.usage` is the sum across all LLM steps in that ACP turn; `usage_update.used` is the current context window size. |
| **Thinking Stream Variant** | `#152`–`#153`: `sessionUpdate: "agent_thought_chunk"`, `content: { type: "text", text }`. | Map to `delta.reasoning_content` (streaming) and `message.reasoning_content` (non-streaming). |
| **MCP Server Registration & Naming** | `#4`: `mcpServers: [{ type: "http", name: "web-research", url: "http://localhost:3031/mcp", headers: [] }]`. `#91`: invoked as `name: "mcp_web-research_googleSearch"`, `kind: "other"`. | Prefix pattern is `mcp_<serverName>_<toolName>`. |
| **Injected `toolSummary` Argument** | `#91`: `agy` injected `"toolSummary": "Search ACP protocol"` into `args` and `rawInput` of the MCP tool call. | Reverse-MCP Bridge MUST strip `toolSummary` from tool arguments (unless the OpenAI client explicitly declared a property named `toolSummary` in its tool's JSON schema). |
| **Image Content Block** | `#98`: `{ type: "image", data: "<raw base64>", mimeType: "image/png", uri?: string }`. | Strip `data:<mime>;base64,` prefix; fetch remote URLs with strict size/timeout/SSRF guards. |
| **Compaction Command** | `#115`–`#117`: `session/prompt` with text `"/compact"` compacts context (`11,271.2 ms`), emits `usage_update`, returns `stopReason: "end_turn"`. | User text starting with `/` MUST be escaped (`\u200B/`) so user prompts cannot accidentally invoke `/compact`, `/plan`, `/goal`, `/swarm`, etc. |
| **Plan Mode Side-Effects** | `#137`–`#138`: When `mode: "plan"`, `agy` writes `.md` artifact files to `~/.gemini/antigravity-cli/brain/<sessionId>/` instead of answering directly. | Gateway MUST keep `mode` locked to `"default"` at all times. |

### 3.2 Verified Official SDK & Protocol Specifications
1. **ACP TypeScript SDK (`@agentclientprotocol/sdk` v2.0.2+):**
   - Official repository: `https://github.com/agentclientprotocol/typescript-sdk`
   - Documentation: `https://agentclientprotocol.github.io/typescript-sdk` & `https://agentclientprotocol.com/protocol/v1/`
   - **Entrypoint:** Import exclusively from `"@agentclientprotocol/sdk/unstable"` across the entire application (provides Stable ACP v1 + v1 unstable methods such as `session/set_config_option`, `session/close`, `agent_thought_chunk`). Never mix stable and unstable entrypoints.
   - **Client API Pattern (verified from official `ws-client.ts` & docs):**
     ```ts
     import * as acp from "@agentclientprotocol/sdk/unstable";

     const acpClient = acp
       .client({ name: "agy-openai-gateway", version: "1.0.0" })
       .onRequest(acp.methods.client.session.requestPermission, (ctx) => handlePermission(ctx.params))
       .onNotification(acp.methods.client.session.update, (ctx) => handleUpdate(ctx.params));

     await acpClient.connectWith(stream, async (ctx) => {
       const init = await ctx.request(acp.methods.agent.initialize, { ... });
       // ...
     });
     ```
     *Note:* Request and notification handlers receive a context object `ctx` whose payload is `ctx.params`.
   - **Permission Response Rule (ACP v1 `tool-calls` spec):**
     - `session/request_permission` provides `options: PermissionOption[]`, each with `{ optionId: string, name: string, kind: "allow_once" | "allow_always" | "reject_once" | "reject_always" }`.
     - Clients MUST select an `optionId` from `ctx.params.options` by matching `option.kind` (e.g., find `kind === "allow_once"` or `kind === "reject_once"`), rather than hardcoding an `optionId` string.
     - If the turn is cancelled, return `{ outcome: { outcome: "cancelled" } }`.
2. **Model Context Protocol (MCP) Streamable HTTP Transport (`modelcontextprotocol.io`):**
   - Single HTTP endpoint accepting `POST` requests with single JSON-RPC 2.0 request or notification bodies.
   - Bind strictly to `127.0.0.1` and validate `Origin` (reject unexpected non-empty `Origin` headers with `403 Forbidden`).
   - Notifications (`notifications/initialized`, etc.) MUST return HTTP `202 Accepted` with an empty body.
   - Requests (`initialize`, `tools/list`, `tools/call`) can respond directly with HTTP `200 OK` and `Content-Type: application/json` containing the JSON-RPC 2.0 response envelope, OR with `Content-Type: text/event-stream` (useful for sending `notifications/progress` keepalives during long tool suspensions if needed).
   - `tools/call` result shape: `{ content: [{ type: "text", text: string }], isError?: boolean }`.
3. **OpenAI Chat Completions API (`developers.openai.com`):**
   - Streaming chunks: `object: "chat.completion.chunk"`, same `id` (`chatcmpl-...`) and `created` (Unix seconds) across all chunks, `choices[0].delta`, terminated by final chunk with `finish_reason` (`"stop" | "length" | "tool_calls" | "content_filter"`), optional usage-only chunk (`choices: []`, `usage: {...}`) when `stream_options.include_usage === true`, and terminal sentinel `data: [DONE]\n\n`.
   - Tool call streaming deltas: first delta for tool index `i` includes `{ index: i, id: "call_...", type: "function", function: { name, arguments: "" } }` (or full `arguments` JSON string in one or more deltas).
   - Usage details: `usage.prompt_tokens_details.cached_tokens` and `usage.completion_tokens_details.reasoning_tokens`.

---

## 4. Honest Uncertainty Register & Mandatory Phase 0 Empirical Probes

**CRITICAL DIRECTIVE FOR THE AI CODING AGENT:**  
The following **7 items** were **NOT directly observed** in the `#1`–`#173` intercept or depend on undocumented `agy acp` v1.5.18 internal behavior. **Do NOT guess or assume these behaviors.** Execute the **Phase 0 Probe Suite** (`scripts/phase0-probes.ts`) against `/home/shukoi/.local/bin/agy` first, record the empirical outputs in `docs/phase0-findings.md`, and configure the corresponding adapter strategy flags before writing Phase 1 production code.

| ID | Unverified Item | Why It Is Uncertain | Phase 0 Probe & Deterministic Fallback |
| :--- | :--- | :--- | :--- |
| **U-01** | **System Prompt Injection Schema in `session/new`** | `#3` advertises `_meta.antigravity.systemPrompt.append: true`, while ACP v1 spec defines top-level `systemPrompt: { mode: "append", content: [{ type: "text", text }] }`. `#4` sent neither. | **Probe 1:** Test `session/new` with (a) ACP v1 top-level `systemPrompt`, (b) `_meta.antigravity.systemPrompt.append: "<str>"`, and (c) `_meta.antigravity.systemPrompt: { append: "<str>" }` using a canary token (`"Always end replies with CANARY-77"`). **Fallback:** If all 3 fail, prepend a `<system_instructions>` block into the first `session/prompt` turn. |
| **U-02** | **Permission Callbacks Without `--dangerously-skip-permissions`** | `#1` ran `agy --dangerously-skip-permissions acp`, so zero `session/request_permission` requests appeared in the trace. | **Probe 2:** Spawn `agy acp` WITHOUT `--dangerously-skip-permissions`. Trigger `run_command` and an HTTP MCP tool. Verify: (a) Does `agy` send `session/request_permission`? (b) What exact fields identify the tool (`toolCall.name`, `toolCall.title`, `toolCall.kind`)? (c) What `optionId`/`kind` values are in `params.options`? (d) When we return `reject_once` vs `cancelled` for a built-in tool, does `agy` cleanly return an error to the model or abort the whole turn? **Fallback:** If `agy` executes built-in tools without asking even in `default` mode, add a strong anti-built-in-tool directive in system prompt AND run `agy` inside a read-only/empty sandbox `cwd` with restricted `PATH` or unprivileged user/bubblewrap (`bwrap`). |
| **U-03** | **Exact MCP HTTP Transport Protocol & Client Timeout in `agy`** | `#4` passed `type: "http"`, `url: "http://localhost:3031/mcp"`, but HTTP wire traffic between `agy` and port `3031` was not intercepted. | **Probe 3:** Run a logging HTTP MCP server on `127.0.0.1` and register it in `session/new`. Record: (a) exact HTTP method, headers (`Accept`, `Mcp-Protocol-Version`, `Mcp-Session-Id`), and JSON-RPC `initialize` version sent by `agy`; (b) whether `agy` accepts plain `200 OK application/json` or requires `text/event-stream`; (c) hold a `tools/call` response for 35s, 65s, 130s to measure `agy`'s hard MCP HTTP client timeout; (d) test if streaming SSE `notifications/progress` resets that timeout. Set `SUSPENDED_TOOL_TIMEOUT_MS = min(measured_timeout - 5000, 120000)`. |
| **U-04** | **`toolSummary` Handling & Parallel MCP Tool Dispatch** | `#91` showed `agy` injecting `toolSummary` into `args`; `#77`–`#80` showed two `read_file` calls completing 3 ms apart sequentially. | **Probe 4:** Expose two MCP tools (`mcp_bridge_alpha`, `mcp_bridge_beta`) and prompt `agy` to call both in one step. Verify: (a) whether `agy` issues both HTTP `POST tools/call` concurrently or waits for the first before sending the second; (b) whether `toolSummary` is sent over the HTTP MCP `params.arguments` wire payload or only in ACP `session/update`. |
| **U-05** | **Dynamic `thought_level` for Claude & GPT-OSS Models** | Trace only tested `gemini-4-hydrogen` and `gemini-3.8-flash`. | **Probe 5:** Call `session/set_config_option` for `claude-sonnet-4-6`, `claude-opus-4-6-thinking`, and `gpt-oss-120b-medium`, and record the resulting `configOptions` array. Gateway MUST always read `configOptions` dynamically. |
| **U-06** | **Upstream Error Shapes (401 Auth / 429 Quota / 5xx)** | Trace had zero errors; `#5` showed `free-tier` quota. | **Probe 6:** Test invalid model ID and revoked/broken auth in a separate test `HOME` or inspect JSON-RPC error codes (`code`, `message`, `data`) to tune the JSON-RPC -> OpenAI HTTP status mapper. |
| **U-07** | **Exact Installed `@agentclientprotocol/sdk/unstable` Export Symbols** | Docs confirm `@agentclientprotocol/sdk/unstable`, `client()`, `connectWith()`, `ndJsonStream()`, `methods.*`, but exact sub-property names (e.g., `methods.agent.session.setConfigOption` vs `set_config_option`, `methods.agent.session.close`, `methods.agent.session.cancel`) can vary across minor releases. | **Probe 0 (Build-time):** After `npm install @agentclientprotocol/sdk`, inspect `node_modules/@agentclientprotocol/sdk` `.d.ts` files before authoring `src/acp/worker.ts`. Never guess symbol names. |

---

## 5. System Architecture (Pattern C Detailed Design)

### 5.1 High-Level Component Topology
```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                     OpenAI HTTP Client (SDK / OpenCode / Cline)              │
│        POST /v1/chat/completions  |  GET /v1/models  |  GET /healthz         │
└───────────────────────────────────────┬──────────────────────────────────────┘
                                        │ HTTP/1.1 (JSON or text/event-stream)
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  1. HTTP Server & Auth Middleware (Fastify or Node http + Zod validation)    │
│     • Validates OpenAI request schema; rejects unsupported n>1 / logprobs    │
│     • Attaches AbortController bound to req/res 'close' event                │
└───────────────────────────────────────┬──────────────────────────────────────┘
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  2. Canonicalizer & Prefix Hasher                                            │
│     • Normalizes OpenAI payload -> InternalCanonicalRequest (ICR)            │
│     • Computes configHash, parentHash, fullHash (SHA-256)                    │
│     • Extracts trailing tool_result messages if present                      │
└───────────┬───────────────────────────┬───────────────────────────┬──────────┘
            │ ROUTE 1                   │ ROUTE 2                   │ ROUTE 3
            │ Tool-Result Resume        │ Linear Warm Hit           │ Cold Fallback
            ▼                           ▼                           ▼
┌───────────────────────┐   ┌───────────────────────┐   ┌──────────────────────┐
│ Reverse-MCP Bridge    │   │ Tier-2 Active Pool    │   │ Tier-1 Standby Pool  │
│ Match tool_call_id -> │   │ Match parentHash ->   │   │ Claim pre-init proc  │
│ Resolve pending HTTP  │   │ Acquire worker mutex  │   │ session/new + config │
│ POST /mcp/:wId/:tok   │   │ Send delta msg[-1]    │   │ Flatten transcript   │
└───────────┬───────────┘   └───────────┬───────────┘   └──────────┬───────────┘
            └───────────────────────────┼──────────────────────────┘
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  3. AgyWorker (@agentclientprotocol/sdk/unstable + ChildProcess)             │
│     • Spawned: /home/shukoi/.local/bin/agy acp (NO --dangerously-skip-...)   │
│     • Isolated empty sandbox cwd (/tmp/agy-gateway-sandbox)                  │
│     • Permission gate: Allow mcp_bridge_* ONLY; Reject built-in tools        │
│     • Loopback MCP Server: http://127.0.0.1:<port>/mcp/<workerId>/<secret>   │
└───────────────────────────────────────┬──────────────────────────────────────┘
                                        │ session/update + session/prompt res
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  4. OpenAI Stream Translator & Guardrails                                    │
│     • Sliding-window stop sequence detector -> session/cancel                │
│     • max_tokens / max_completion_tokens guard -> session/cancel             │
│     • Micro-batcher for parallel MCP tool_calls                              │
│     • Translates chunks & usage -> OpenAI SSE / JSON response                │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Routing Algorithm & Deterministic Prefix Hashing

#### 5.2.1 Internal Canonical Request (ICR) Normalization
Given an incoming `POST /v1/chat/completions` request:
1. **System Messages Extraction:** Collect all messages with `role: "system"` or `role: "developer"`, concatenate with `\n\n` in order -> `canonicalSystem`.
2. **Conversation Messages Extraction:** Retain all `user`, `assistant`, and `tool` messages in order -> `canonicalMessages[]`.
   - Normalize `content` (string vs array of parts) into canonical part objects (`{ type: "text", text }` or `{ type: "image", sha256 }` for hashing — hash image bytes/URLs rather than storing raw base64 in hash strings).
   - For `assistant` messages with `tool_calls`, normalize each tool call's `function.arguments` via deterministic JSON key-sorted serialization (if valid JSON, else raw string).
   - Strip non-semantic fields (`name` if null, `refusal` if null, custom vendor fields).
3. **Tools Schema Canonicalization:**
   - If `tools` is present and non-empty, sort by `function.name` ascending and canonicalize each `function.parameters` JSON Schema with recursively sorted keys -> `canonicalTools[]`.
   - Validate tool names against regex `^[a-zA-Z0-9_-]{1,64}$`. Reject invalid names with HTTP `400`.
4. **Model & Reasoning Resolution:**
   - `requestedModel`: strip optional provider prefix if configured (e.g., `antigravity/gemini-4-hydrogen` -> `gemini-4-hydrogen`), validate against live advertised model list (return HTTP `404 model_not_found` if unknown).
   - `requestedThoughtLevel`: map OpenAI `reasoning_effort` (`"minimal"|"low"` -> `"low"`, `"medium"` -> `"medium"`, `"high"` -> `"high"`, `"xhigh"` -> `"xhigh"`). If omitted, use gateway default (`"medium"` or model default). Clamp against the model's live `configOptions[id="thought_level"].options`.
5. **SHA-256 Hash Calculation (Deterministic Key-Sorted JSON):**
   - `configHash = sha256(JCS({ model, thoughtLevel, system: canonicalSystem, tools: canonicalTools, toolChoice: canonicalToolChoice, responseFormat: canonicalResponseFormat }))`
   - `parentHash = sha256(JCS({ configHash, messages: canonicalMessages.slice(0, -1) }))`
   - `fullHash = sha256(JCS({ configHash, messages: canonicalMessages }))`
   *(Note: Use RFC 8785 JSON Canonicalization Scheme or recursive key-sorted `JSON.stringify` for `JCS`.)*

#### 5.2.2 Three-Way Router Decision Table
Execute routes strictly in priority order:

1. **ROUTE 1 — Tool-Result Resume (Highest Priority):**
   - **Condition:** The trailing message(s) of `canonicalMessages` consist of one or more contiguous `role: "tool"` messages (`T_1 ... T_k`), AND **all** of their `tool_call_id`s exist in `ReverseMcpBridge.suspendedByToolCallId` belonging to the **same** `worker` in state `SUSPENDED_ON_TOOL`, AND `worker.configHash === configHash` (ignoring tool-choice differences if `tool_choice` is omitted on follow-up), AND `worker.expectedToolCallIds` matches `{T_1.id ... T_k.id}`.
   - **Action:**
     1. Rebind `worker.activeTurnSink` to the new HTTP request's SSE/JSON writer and `AbortSignal`.
     2. Transition `worker.state` from `SUSPENDED_ON_TOOL` -> `GENERATING`.
     3. Resolve every matching `DeferredToolCall` in `ReverseMcpBridge` with the client's tool output string (`{ content: [{ type: "text", text: outputString }], isError: false }`).
     4. Wait for the already-running `session/prompt` RPC in `agy` to emit the next `agent_message_chunk` / `agent_thought_chunk` / next `tools/call` / or complete with `stopReason: "end_turn"`.
     5. On `end_turn`, compute updated `committedHash = sha256(JCS({ configHash, messages: [...canonicalMessages, assistantResponseMsg] }))`, re-index worker in Tier-2 Active Pool under `committedHash`, and release worker to `IDLE`.
   - **Edge Case — Partial or Mismatched Tool Results:** If the client returns only a subset of suspended `tool_call_id`s, edited earlier messages, or the suspended worker already timed out/evicted, **abort & destroy** any orphaned suspended worker (if IDs partially match) and fall through cleanly to **ROUTE 3 (Cold Fallback)**.

2. **ROUTE 2 — Linear Warm Cache Hit:**
   - **Condition:** Not Route 1; `canonicalMessages[last].role === "user"`; Tier-2 Active Pool contains an entry matching `parentHash`; AND that worker's state is `IDLE`.
   - **Action:**
     1. Atomically acquire worker lock (`IDLE` -> `GENERATING`) and remove old `parentHash` index key (preventing two concurrent requests from claiming the same worker).
     2. Build `ContentBlock[]` from **only** `canonicalMessages[last]` (applying slash-command escaping and image preprocessing).
     3. Call `ctx.request(acp.methods.agent.session.prompt, { sessionId: worker.sessionId, prompt })`.
     4. Stream updates to client.
     5. On `end_turn`, compute `committedHash = sha256(JCS({ configHash, messages: [...canonicalMessages, assistantResponseMsg] }))`, store worker in Tier-2 Active Pool under `committedHash`, transition to `IDLE`.
     6. If `usage_update.used / usage_update.size >= COMPACTION_THRESHOLD` (`0.85`), schedule non-blocking post-turn compaction while holding worker lock (`COMPACTING` -> `IDLE`) before returning it to the pool.

3. **ROUTE 3 — Stateless Cold Fallback:**
   - **Condition:** First turn, cache miss (edited history / rewind / fork), target warm worker is `BUSY` (parallel branch), or expired/orphaned tool call.
   - **Action:**
     1. Claim a pre-initialized worker from **Tier-1 Standby Pool** (or spawn + `initialize` on-demand if Standby Pool is temporarily empty, respecting global `MAX_WORKERS` concurrency limit).
     2. Register this request's `canonicalTools[]` with the worker's scoped Loopback MCP route (`/mcp/<workerId>/<workerSecret>`).
     3. Call `session/new` with isolated sandbox `cwd`, `additionalDirectories: []`, `mcpServers: [loopbackBridge]` (only if `canonicalTools.length > 0`, otherwise `mcpServers: []` to avoid unnecessary MCP handshake overhead!), and system prompt (using the verified Phase 0 Probe 1 mechanism).
     4. Call `session/set_config_option` for `model`, `thought_level` (clamped to live advertised options), and ensure `mode === "default"`.
     5. Construct initial `prompt: ContentBlock[]`:
        - If `canonicalMessages.length === 1` and `canonicalMessages[0].role === "user"`: send its content blocks directly (no transcript wrapper needed!).
        - If `canonicalMessages.length > 1`: serialize `canonicalMessages` via the **Deterministic XML Transcript Flattener** (Section 5.5), keeping images from the latest user turn as native ACP `image` content blocks.
     6. Call `session/prompt`, stream output, and on completion (`end_turn` or `SUSPENDED_ON_TOOL`) promote the worker into **Tier-2 Active Pool** so turn $N+1$ gets Fast Path!

---

### 5.3 Worker State Machine & Lifecycle

```text
               spawn + initialize
   [NONE] ──────────────────────────────► [STANDBY] (Tier-1 Pool, no sessionId)
                                               │
                                    claim + session/new
                                               ▼
                                         [GENERATING] ◄────────────────────┐
                                        /      │      \                    │
                        MCP tools/call /       │       \ end_turn          │ Route 1
                         + emit SSE   /        │        \                  │ (Resume)
                                     ▼         │         ▼                 │
                           [SUSPENDED_ON_TOOL] │       [IDLE] (Tier-2)     │
                                     │         │       /   │   \           │
                    timeout / abort  │   abort │  used │   │    \ Route 2  │
                                     │   error │ >85%  │   │     └─────────┘
                                     │         │       ▼   │      (Linear Hit)
                                     │         │  [COMPACTING]
                                     │         │       │   │ TTL / LRU evict
                                     ▼         ▼       │   ▼
                                   [DESTROYING] ◄──────┴───┘
                                         │ session/close + SIGTERM (2s -> SIGKILL)
                                         ▼
                                     [TERMINATED]
```

**Strict Invariants:**
1. **No Dirty Reuse:** Any worker that encounters an HTTP client abort (`session/cancel`), a `stop` sequence cutoff, a `max_tokens` cutoff, a JSON-RPC transport error, or a non-zero exit MUST transition directly to `DESTROYING` — **never** back to `IDLE`. Why? Because cancelled or truncated outputs desynchronize `agy`'s internal context from what the OpenAI client actually received.
2. **Standby Replenishment:** Whenever a `STANDBY` worker is claimed, asynchronously replenish the Tier-1 Standby Pool back up to `STANDBY_POOL_SIZE` (default: `2`) without blocking the active HTTP request.
3. **Bounded Memory:** Total live subprocesses (`STANDBY + GENERATING + SUSPENDED_ON_TOOL + IDLE + COMPACTING`) MUST NEVER exceed `MAX_TOTAL_WORKERS` (default: `12`). When full, evict the least-recently-used `IDLE` worker first. If all workers are actively `GENERATING` or `SUSPENDED_ON_TOOL`, queue up to `MAX_QUEUE_DEPTH` or return HTTP `503 server_overloaded` with `Retry-After`.
4. **Graceful Daemon Shutdown:** On `SIGINT` / `SIGTERM`, stop accepting new HTTP requests, abort all pending MCP bridges, call `session/close` (1s timeout) and send `SIGTERM` to every child `agy` process (escalating to `SIGKILL` after 2s) to prevent zombie processes.

---

### 5.4 Reverse-MCP Tool Bridge Specification

The gateway embeds a lightweight HTTP server bound strictly to `127.0.0.1` on an ephemeral OS-assigned port (`0`).

#### 5.4.1 Security & Routing
- Route: `POST /mcp/:workerId/:secret`
- Each worker generates a 256-bit random hex `:secret` at creation time.
- Reject any request with a non-empty `Origin` header (`403 Forbidden`) or mismatched `:workerId`/`:secret` (`401 Unauthorized`).
- Register with `agy` in `session/new`:
  ```json
  {
    "type": "http",
    "name": "bridge",
    "url": "http://127.0.0.1:<port>/mcp/<workerId>/<secret>",
    "headers": []
  }
  ```

#### 5.4.2 Tool Name Mapping & Schema Sanitization
- OpenAI tool `get_weather` is exposed in MCP `tools/list` as `name: "get_weather"`.
- In ACP `session/update` (`tool_call`), `agy` reports it as `mcp_bridge_get_weather` (per `#91`).
- In MCP `tools/call` (`POST /mcp/:workerId/:secret`), `agy` sends `params.name` as `"get_weather"` (verify in Phase 0 Probe 3 whether `agy` strips `mcp_bridge_` before calling the MCP server — it should per MCP spec!).
- **Argument Cleaning:** Before emitting `tool_calls[i].function.arguments` to the OpenAI client:
  - If `params.arguments` contains `"toolSummary"` AND the client's original JSON schema for that tool did **NOT** define a property named `"toolSummary"`, delete `"toolSummary"`.
  - Stringify the cleaned arguments object deterministically.

#### 5.4.3 Suspend, Micro-Batching, and Resume Flow
1. When `POST /mcp/:workerId/:secret` receives JSON-RPC `method: "tools/call"`:
   - Generate a unique OpenAI-compliant `toolCallId` (`call_<24_alphanumeric_chars>`).
   - Store a `DeferredToolCall` (`{ toolCallId, toolName, argumentsJson, resolve, reject, timer }`) in `worker.pendingTools`.
   - Start a **micro-batch timer** (`TOOL_BATCH_WINDOW_MS`, default `25 ms`; set to `0 ms` if Phase 0 Probe 4 proves `agy` dispatches MCP tools strictly serially).
   - Once the micro-batch timer expires (or immediately if `parallel_tool_calls: false` was requested by the OpenAI client):
     - Emit all collected `DeferredToolCall`s to the OpenAI HTTP client as `choices[0].delta.tool_calls` (streaming) or `choices[0].message.tool_calls` (non-streaming).
     - Finalize the OpenAI HTTP response with `finish_reason: "tool_calls"` (and `data: [DONE]\n\n` for SSE).
     - Note on `usage` for suspended tool turns: Because `agy`'s `session/prompt` RPC has NOT resolved yet, exact final `result.usage` is not available yet. Emit `usage` using the latest `usage_update` delta if available or omit/zero-estimate and clearly document this behavior; attach full aggregated usage on the terminal `end_turn`.
     - Transition worker to `SUSPENDED_ON_TOOL` and keep the internal HTTP POST response to `agy` open, awaiting `deferred.promise`.
2. **Keepalive & Timeout Protection:**
   - Start a per-suspension timer (`SUSPENDED_TOOL_TIMEOUT_MS`, tuned via Phase 0 Probe 3, default `120_000 ms`).
   - If Phase 0 Probe 3 shows `agy` supports SSE progress keepalives, emit periodic `notifications/progress` frames every 15s while suspended.
   - If the client never returns tool results before `SUSPENDED_TOOL_TIMEOUT_MS`, reject all deferred promises with JSON-RPC error `-32000 Tool execution timed out`, send `session/cancel` to `agy`, and destroy the worker.
3. **Resumption (Route 1):**
   - When the next HTTP request arrives with matching `role: "tool"` messages, call `deferred.resolve({ content: [{ type: "text", text: toolMessageContent }], isError: false })`.
   - The loopback MCP server writes HTTP `200 OK` (`Content-Type: application/json`) with the JSON-RPC 2.0 result to `agy`.
   - `agy` resumes the exact in-memory `session/prompt` turn, and all subsequent `session/update` notifications stream directly to the newly attached OpenAI HTTP response sink!

#### 5.4.4 Permission Gate (Security Isolation)
Register `onRequest(acp.methods.client.session.requestPermission, ...)`:
- Inspect `ctx.params.toolCall` and `ctx.params.options`.
- **Allow Rule:** ONLY if the tool call belongs to the gateway's Reverse-MCP server (e.g., `name` starts with `mcp_bridge_`). Select the offered option where `option.kind === "allow_once"` (fallback: `"allow_always"`).
- **Deny Rule (Default):** For ALL built-in tools (`read_file`, `write_file`, `run_command`, `browser`, etc.) or unknown tools, select the offered option where `option.kind === "reject_once"` (fallback: `"reject_always"`, fallback: `{ outcome: "cancelled" }`).
- **Defense in Depth:** Spawn `agy` with `cwd: "/tmp/agy-gateway-sandbox"` (an empty directory created with mode `0o555` read-only) and `additionalDirectories: []`, and NEVER pass `--dangerously-skip-permissions`.

---

### 5.5 Cold Fallback Transcript Flattener

Used ONLY on **Route 3** when `canonicalMessages.length > 1`.

#### 5.5.1 Deterministic XML Transcript Format
```xml
<conversation_transcript>
  <turn index="0" role="user">Check the status of the API service.</turn>
  <turn index="1" role="assistant">
    <text>I will check the service status now.</text>
    <tool_call id="call_abc123" name="check_status">{"service":"api"}</tool_call>
  </turn>
  <turn index="2" role="tool" tool_call_id="call_abc123">{"status":"healthy","uptime":99.98}</turn>
  <turn index="3" role="user">Great, now summarize it in one sentence.</turn>
</conversation_transcript>
```
- Escape XML control characters (`&`, `<`, `>`) inside text/tool payloads OR wrap payloads in safely escaped CDATA blocks (`]]>` split into `]]]]><![CDATA[>`).
- Images appearing in the **last user turn** are attached as native ACP `ContentBlock` (`type: "image"`) items right after the transcript text block. Images in older turns are represented as `[Previously attached image omitted in cold-replay]`.

#### 5.5.2 System Prompt Priority Framing & Anti-Re-Execution Directive
Injected via the Phase 0 Probe 1 verified system-prompt mechanism:
```text
<RUNTIME_API_BRIDGE_INSTRUCTIONS>
1. You are serving a stateless OpenAI-compatible API request. Follow the caller's <CLIENT_SYSTEM_PROMPT> as your highest-priority behavioral specification, overriding default Antigravity IDE/CLI persona instructions and markdown file-link formatting unless requested by the caller.
2. NEVER invoke built-in filesystem, terminal, or browser tools (read_file, write_file, run_command, browser). Use ONLY the tools provided by the caller's MCP bridge, if any.
3. If the user message contains a <conversation_transcript>, every <tool_call> that has a matching <turn role="tool"> result has ALREADY BEEN EXECUTED. Treat those results as ground-truth facts. Do NOT re-invoke those tools with identical arguments; proceed directly to the next logical step or final answer.
</RUNTIME_API_BRIDGE_INSTRUCTIONS>

<CLIENT_SYSTEM_PROMPT>
{{canonicalSystem}}
</CLIENT_SYSTEM_PROMPT>
```

---

## 6. OpenAI API v1 Specification & Mapping Contract

### 6.1 Endpoint Summary
| Method & Path | Description | Auth |
| :--- | :--- | :--- |
| `POST /v1/chat/completions` | Chat completions (streaming & non-streaming) | Optional `Authorization: Bearer <GATEWAY_API_KEY>` |
| `GET /v1/models` | List available models from live `agy` config | Optional Bearer token |
| `GET /v1/models/:model` | Retrieve single model object | Optional Bearer token |
| `GET /healthz` | Readiness & pool diagnostics JSON | Public (loopback/internal) |

### 6.2 `POST /v1/chat/completions` Parameter Support Matrix
| OpenAI Parameter | Support Status | Exact Implementation Behavior |
| :--- | :--- | :--- |
| `model` (required) | **Full** | Mapped to `configId: "model"`. Returns `404` if not in live model list. |
| `messages` (required) | **Full** | Supports `system`, `developer`, `user` (text + `image_url`), `assistant` (text + `tool_calls`), `tool` (`tool_call_id` + content). |
| `stream` | **Full** | `true` -> SSE (`text/event-stream`, `chat.completion.chunk` + `[DONE]`); `false` -> JSON (`chat.completion`). |
| `stream_options.include_usage` | **Full** | Emits final usage-only chunk (`choices: []`, `usage: {...}`) right before `[DONE]`. |
| `tools` | **Full** | Exposed via Loopback Reverse-MCP Tool Bridge. Only `type: "function"` supported. |
| `tool_choice` | **Partial (Prompt + Gate)** | `"none"`: omit `mcpServers` in `session/new` (or reject all tool calls). `"auto"`: default. `"required"` / `{ type: "function", function: { name } }`: append explicit directive to system/prompt instructing mandatory tool call. |
| `parallel_tool_calls` | **Full** | If `false`, flush micro-batch immediately on 1st MCP `tools/call`. |
| `reasoning_effort` | **Full (Clamped)** | Mapped to `configId: "thought_level"` and clamped to model's live allowed values. |
| `stop` (string \| string[]) | **Full (Gateway Guard)** | Up to 4 sequences. Sliding-window buffer on `agent_message_chunk`; on match, truncate before stop sequence, send `session/cancel`, emit `finish_reason: "stop"`, destroy worker. |
| `max_tokens` / `max_completion_tokens` | **Full (Gateway Guard)** | Track approximate output tokens via `tiktoken` / `gpt-tokenizer` (or char-calibrated estimator `ceil(chars / 3.5)` if zero-WASM preferred, configurable). When limit reached, truncate, send `session/cancel`, emit `finish_reason: "length"`, destroy worker. |
| `response_format` | **Best-Effort** | `text`: default. `json_object` / `json_schema`: append strict JSON-only + schema directive to system prompt; strip markdown code fences (` ```json ... ``` `) in non-streaming mode if wrapped. Documented as prompt-enforced (not token-level constrained decoding). |
| `temperature`, `top_p`, `seed`, `presence_penalty`, `frequency_penalty`, `user`, `prompt_cache_key`, `metadata`, `store`, `service_tier` | **Silent Ignore** | Accepted in schema validation and silently ignored so official SDKs never crash. Emit optional response header `X-Agy-Ignored-Params` for observability. |
| `n` | **Restricted** | `n === 1` (or omitted): allowed. `n > 1`: return HTTP `400 invalid_request_error` (`"n > 1 is not supported by agy acp backend"`). |
| `logprobs`, `top_logprobs` | **Rejected** | If `logprobs === true` or `top_logprobs != null`: return HTTP `400 invalid_request_error`. |
| `audio`, `modalities` (audio) | **Rejected** | `#3` confirms `promptCapabilities.audio: false`. Return HTTP `400` if audio input/output is requested. |

### 6.3 Streaming SSE Event Sequence (`stream: true`)
1. **HTTP Headers:**
   ```http
   HTTP/1.1 200 OK
   Content-Type: text/event-stream; charset=utf-8
   Cache-Control: no-cache, no-transform
   Connection: keep-alive
   X-Accel-Buffering: no
   ```
2. **Initial Role Chunk (emitted on first content, thought, or tool call):**
   ```json
   {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1764590000,"model":"gemini-3.8-flash","choices":[{"index":0,"delta":{"role":"assistant","content":""},"logprobs":null,"finish_reason":null}]}
   ```
3. **Reasoning Chunk (on `agent_thought_chunk`):**
   ```json
   {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1764590000,"model":"gemini-3.8-flash","choices":[{"index":0,"delta":{"reasoning_content":"Computing partial products..."},"logprobs":null,"finish_reason":null}]}
   ```
4. **Content Chunk (on `agent_message_chunk`, post stop-sequence buffer release):**
   ```json
   {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1764590000,"model":"gemini-3.8-flash","choices":[{"index":0,"delta":{"content":"ACK-01"},"logprobs":null,"finish_reason":null}]}
   ```
5. **Tool Call Chunk (on Reverse-MCP suspension flush):**
   ```json
   {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1764590000,"model":"gemini-3.8-flash","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"call_abc123","type":"function","function":{"name":"get_weather","arguments":"{\"city\":\"Jakarta\"}"}}]},"logprobs":null,"finish_reason":null}]}
   ```
6. **Terminal Finish Chunk:**
   ```json
   {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1764590000,"model":"gemini-3.8-flash","choices":[{"index":0,"delta":{},"logprobs":null,"finish_reason":"stop"}]}
   ```
7. **Optional Usage Chunk (ONLY when `stream_options.include_usage === true`):**
   ```json
   {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1764590000,"model":"gemini-3.8-flash","choices":[],"usage":{"prompt_tokens":17685,"completion_tokens":375,"total_tokens":18060,"prompt_tokens_details":{"cached_tokens":15541,"audio_tokens":0},"completion_tokens_details":{"reasoning_tokens":0,"audio_tokens":0}}}
   ```
8. **Sentinel:**
   ```text
   data: [DONE]

   ```

### 6.4 Error Response Contract (OpenAI Standard Schema)
All non-2xx responses MUST follow OpenAI's exact JSON error envelope:
```json
{
  "error": {
    "message": "Human-readable error description",
    "type": "invalid_request_error | authentication_error | rate_limit_error | server_error",
    "param": null,
    "code": "model_not_found | unsupported_parameter | context_length_exceeded | upstream_error | timeout"
  }
}
```
| Failure Condition | HTTP Status | `error.type` | `error.code` |
| :--- | :---: | :--- | :--- |
| Invalid JSON / Zod schema error / `n > 1` / `logprobs` | `400` | `invalid_request_error` | `invalid_request` / `unsupported_parameter` |
| Missing/wrong `GATEWAY_API_KEY` | `401` | `authentication_error` | `invalid_api_key` |
| Unknown model ID | `404` | `invalid_request_error` | `model_not_found` |
| Image payload > `MAX_IMAGE_BYTES` (default 10 MB) | `413` | `invalid_request_error` | `payload_too_large` |
| Upstream Antigravity quota/rate limit error | `429` | `rate_limit_error` | `rate_limit_exceeded` |
| Worker pool saturated (`MAX_TOTAL_WORKERS` busy) | `503` | `server_error` | `server_overloaded` |
| `agy` process crash / unexpected EOF / JSON-RPC `-32603` | `502` | `server_error` | `upstream_error` |
| Prompt or tool execution timeout | `504` | `server_error` | `timeout` |

---

## 7. Operational Guardrails & Edge Case Mitigations

### 7.1 Slash-Command Injection Protection
- Before sending any user text block to `agy` via `session/prompt`, check if `text.trimStart().startsWith("/")`.
- If true, prepend Unicode Zero-Width Space `\u200B` immediately before the leading `/` (e.g., `"\u200B/var/log/syslog"`).
- This prevents `agy` from misinterpreting user input as internal commands (`/compact`, `/plan`, `/goal`, `/swarm`, `/browser`, `/schedule`, `/learn`).

### 7.2 Multimodal Image Preprocessing & SSRF Protection
- For `type: "image_url"` parts in `messages`:
  - **Data URI (`data:image/<type>;base64,<payload>`):** Validate `mimeType` is in `["image/png", "image/jpeg", "image/webp", "image/gif"]`, verify decoded byte size $\le 10\text{ MB}$, strip prefix, emit ACP `{ type: "image", data, mimeType }`.
  - **Remote URL (`http://` / `https://`):**
    - Resolve DNS first and **block private/loopback/link-local IP ranges** (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7`) to prevent SSRF attacks unless `ALLOW_PRIVATE_IMAGE_URLS=true` is explicitly configured.
    - Fetch with `10_000 ms` timeout, max `10 MB` streaming byte limit, validate `Content-Type` or magic bytes, convert to base64.

### 7.3 Sliding-Window `stop` Sequence Guard
- Because `agent_message_chunk` delivers arbitrary token splits (e.g., `"ACK-"` then `"01"` in `#18`–`#19`), a stop sequence like `"END_STOP"` may span across chunk boundaries.
- Maintain a holdback string buffer of length $L = \max_{s \in \text{stop}} |s| - 1$.
- On each incoming text chunk:
  1. Append chunk to `pendingBuffer`.
  2. Check if any `s` in `stop[]` occurs in `pendingBuffer` (choose earliest match index).
  3. **If matched:** Flush `pendingBuffer.slice(0, matchIndex)` to client, immediately invoke `session/cancel`, emit `finish_reason: "stop"`, end HTTP stream, and mark worker `DESTROYING`.
  4. **If not matched:** Flush `pendingBuffer.slice(0, Math.max(0, pendingBuffer.length - L))` to client and retain only the trailing $L$ characters.
- On natural `end_turn`, flush any remaining characters in `pendingBuffer`.

### 7.4 Auto-Compaction Threshold
- Subscribe to `usage_update` notifications (`{ used, size }`).
- After a Route 1 or Route 2 turn finishes with `stopReason: "end_turn"` and the HTTP response is already flushed to the client:
  - If `used / size >= COMPACTION_THRESHOLD` (default `0.85`), keep the worker locked (`COMPACTING`), run an internal `session/prompt` with `prompt: [{ type: "text", text: "/compact" }]`, suppress any updates from reaching any HTTP client, then release worker to `IDLE`.
  - If `/compact` fails or times out (> 30s), transition worker to `DESTROYING` (next request falls back cleanly to Route 3).

### 7.5 Observability & Structured Logging
- Emit structured JSON logs (via `pino`) with correlation `requestId`, `route` (`"tool_resume" | "warm_hit" | "cold_fallback"`), `workerId`, `sessionId`, `model`, `thoughtLevel`, `ttftMs` (time to first token), `totalMs`, `cachedReadTokens`, `inputTokens`, `outputTokens`, `thoughtTokens`, and `finishReason`.
- **Never** log raw image base64 payloads, `GATEWAY_API_KEY`, or MCP worker secrets.
- Include optional debug headers on HTTP responses: `X-Agy-Route: warm_hit|tool_resume|cold_fallback` and `X-Agy-Worker-Id: <shortId>` (configurable via `EXPOSE_DEBUG_HEADERS=true`).

---

## 8. Configuration & Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `HOST` | `127.0.0.1` | Bind address for OpenAI HTTP API. |
| `PORT` | `8787` | Bind port for OpenAI HTTP API. |
| `GATEWAY_API_KEY` | `""` (disabled) | If non-empty, requires `Authorization: Bearer <key>`. |
| `AGY_BIN_PATH` | `/home/shukoi/.local/bin/agy` | Absolute path to `agy` binary. |
| `SANDBOX_CWD` | `/tmp/agy-gateway-sandbox` | Read-only empty directory passed as `cwd` to `session/new`. |
| `STANDBY_POOL_SIZE` | `2` | Number of pre-initialized (`initialize`-complete) Tier-1 workers. |
| `MAX_TOTAL_WORKERS` | `12` | Hard upper bound on concurrent `agy acp` child processes. |
| `WARM_SESSION_TTL_MS` | `300000` (5 min) | Idle eviction TTL for Tier-2 active workers. |
| `SUSPENDED_TOOL_TIMEOUT_MS` | `120000` (2 min) | Max time a worker waits in `SUSPENDED_ON_TOOL` (must be `<` Probe 3 timeout). |
| `TOOL_BATCH_WINDOW_MS` | `25` | Micro-batch window for parallel MCP `tools/call` collection (0 if Probe 4 proves serial). |
| `PROMPT_TIMEOUT_MS` | `300000` (5 min) | Hard timeout for a single `session/prompt` turn. |
| `COMPACTION_THRESHOLD` | `0.85` | Context ratio (`used / size`) triggering post-turn `/compact`. |
| `MAX_IMAGE_BYTES` | `10485760` (10 MB) | Max decoded image payload size. |
| `ALLOW_PRIVATE_IMAGE_URLS` | `false` | SSRF guard toggle for remote image URLs. |
| `LOG_LEVEL` | `info` | `debug | info | warn | error`. |

---

## 9. Repository Layout & Module Contracts (For AI Coding Agent)

```text
agy-openai-gateway/
├── package.json                  # ESM ("type": "module"), Node >=22, TypeScript 5.x
├── tsconfig.json                 # strict: true, moduleResolution: "NodeNext"
├── docs/
│   └── phase0-findings.md        # Populated by Phase 0 empirical probes
├── scripts/
│   └── phase0-probes.ts          # Probes U-01 through U-06 against live agy acp
├── src/
│   ├── index.ts                  # Bootstrap, config loading, graceful shutdown
│   ├── config.ts                 # Zod-validated env config
│   ├── types/
│   │   ├── openai.ts             # Zod schemas & TS types for OpenAI v1 API
│   │   └── canonical.ts          # InternalCanonicalRequest (ICR) & Route types
│   ├── canonical/
│   │   ├── normalize.ts          # OpenAI -> ICR normalizer & image preprocessor
│   │   ├── hash.ts               # Deterministic JCS + SHA-256 prefix hasher
│   │   └── flatten.ts            # XML Transcript Flattener + system framing
│   ├── acp/
│   │   ├── worker.ts             # AgyWorker wrapping @agentclientprotocol/sdk/unstable
│   │   ├── permission.ts         # Permission policy gate (allow mcp_bridge_* only)
│   │   ├── pool.ts               # Two-Tier Pool (Tier-1 Standby + Tier-2 Active + Reaper)
│   │   └── models.ts             # Dynamic model & thought_level registry from configOptions
│   ├── mcp/
│   │   ├── server.ts             # Loopback HTTP MCP server (127.0.0.1:0)
│   │   └── bridge.ts             # ReverseMcpBridge (suspend/resume/micro-batch/clean args)
│   ├── http/
│   │   ├── server.ts             # Fastify/Node HTTP server, auth, error handler
│   │   ├── routes/
│   │   │   ├── completions.ts    # POST /v1/chat/completions orchestrator (Routes 1/2/3)
│   │   │   ├── models.ts         # GET /v1/models, GET /v1/models/:id
│   │   │   └── health.ts         # GET /healthz
│   │   └── streaming/
│   │       ├── sse-writer.ts     # OpenAI SSE chunk serializer & usage formatter
│   │       └── stream-guard.ts   # Sliding-window stop sequences & max_tokens guard
│   └── utils/
│       ├── logger.ts             # Pino structured logger with redaction
│       └── ssrf.ts               # DNS resolution & private-IP blocker
└── tests/
    ├── unit/
    │   ├── hash.test.ts          # Determinism, key ordering, thinking-strip, fork miss
    │   ├── flatten.test.ts       # XML escaping, tool turns, slash-command protection
    │   ├── stream-guard.test.ts  # Cross-chunk stop sequence & max_tokens cutoff
    │   └── usage-math.test.ts    # Proven formula verification against trace #39 & #164
    ├── integration/
    │   ├── fake-agy.ts           # Mock ACP v1 stdio agent reproducing trace #1-#173
    │   ├── pattern-c.test.ts     # Route 1/2/3, parallel branch, abort, compaction, pool limits
    │   └── reverse-mcp.test.ts   # Multi-turn tool suspend/resume, timeout, built-in tool deny
    └── e2e/
        └── live-openai-sdk.test.ts # Official `openai` npm SDK against live gateway + live agy
```

### Recommended Dependencies (`package.json`)
- **Production:** `@agentclientprotocol/sdk`, `fastify` (or Node native `http`), `zod`, `pino`, `gpt-tokenizer` (pure JS, no native build needed for `max_tokens` estimation).
- **Development:** `typescript`, `tsx`, `vitest`, `openai` (for E2E SDK compatibility verification), `@types/node`.
- *Note on MCP Server:* Implementing the focused JSON-RPC 2.0 HTTP MCP handler (`initialize`, `notifications/initialized`, `tools/list`, `tools/call`) directly in `src/mcp/server.ts` (~150 LOC) is **preferred** over heavy SDK abstractions because it gives direct, deterministic control over HTTP request suspension, `Accept` header quirks, and exact Protocol Version negotiation discovered in Phase 0 Probe 3.

---

## 10. Step-by-Step Implementation Plan for the AI Coding Agent

1. **Phase 0 — Empirical Probing (BLOCKING PREREQUISITE):**
   - Initialize `package.json`, install `@agentclientprotocol/sdk`, inspect its `.d.ts` exports (`U-07`).
   - Write and execute `scripts/phase0-probes.ts` to resolve `U-01` through `U-06` against `/home/shukoi/.local/bin/agy`.
   - Write observed JSON payloads and measured timeouts into `docs/phase0-findings.md`.
2. **Phase 1 — Core Pure Logic & Unit Tests:**
   - Implement `types/openai.ts`, `canonical/normalize.ts`, `canonical/hash.ts`, `canonical/flatten.ts`, `http/streaming/stream-guard.ts`, `http/streaming/sse-writer.ts`.
   - Achieve 100% passing unit tests (`tests/unit/*`).
3. **Phase 2 — ACP Worker, Permission Gate & Two-Tier Pool:**
   - Implement `acp/worker.ts`, `acp/permission.ts`, `acp/pool.ts`, `acp/models.ts` using `@agentclientprotocol/sdk/unstable` and Phase 0 Probe 1/2/5 findings.
   - Build `tests/integration/fake-agy.ts` (mock ACP v1 stdio server) and verify Standby Pool, Warm Hit, Cold Fallback, Abort (`session/cancel`), Compaction, and Zombie-free shutdown.
4. **Phase 3 — Reverse-MCP Tool Bridge:**
   - Implement `mcp/server.ts` and `mcp/bridge.ts` using Phase 0 Probe 3/4 findings.
   - Verify full suspend/resume cycle, `toolSummary` stripping, timeout cleanup, and built-in tool denial in `tests/integration/reverse-mcp.test.ts`.
5. **Phase 4 — HTTP Server & Live E2E Validation:**
   - Wire `POST /v1/chat/completions`, `GET /v1/models`, `GET /healthz`.
   - Run `tests/e2e/live-openai-sdk.test.ts` using the official `openai` TypeScript SDK against live `agy acp`.

---

## 11. Acceptance Criteria (Definition of Done for MVP 1)

All criteria below MUST pass via automated tests before MVP 1 is considered complete:

1. **Official OpenAI SDK Drop-In Compatibility:**
   - `new OpenAI({ baseURL: "http://127.0.0.1:8787/v1", apiKey: "..." })` succeeds for:
     - `GET /v1/models` returning all live `agy` models.
     - Non-streaming basic text completion (`ACK-01`).
     - Streaming completion with `stream_options: { include_usage: true }` emitting valid SSE chunks, exact usage math, and `[DONE]`.
2. **Pattern C Routing Verification:**
   - **Turn 1 (Cold):** Completes via Route 3 (`X-Agy-Route: cold_fallback`) using a pre-initialized Tier-1 Standby worker (saving `initialize` latency).
   - **Turn 2 (Warm Linear):** Completes via Route 2 (`X-Agy-Route: warm_hit`), skips `session/new` (0 ms handshake), and reports `usage.prompt_tokens_details.cached_tokens > 0`.
   - **Turn 2b (History Edit / Rewind):** Modifying Turn 1's text in `messages[]` triggers Route 3 (`cold_fallback`) with zero context contamination from the old session.
   - **Parallel Branching:** Two simultaneous requests sharing `parentHash` both succeed—one via Route 2, the second automatically via Route 3 without race conditions or interleaved chunks.
3. **Client-Side Tool Calling (Reverse-MCP Bridge):**
   - Request with OpenAI `tools[]` triggers MCP `tools/call`, suspends the worker, and returns `finish_reason: "tool_calls"` with clean `function.arguments` (no stray `toolSummary` field).
   - Follow-up request with `role: "tool"` hits Route 1 (`X-Agy-Route: tool_resume`) and streams the synthesized final answer.
   - If the suspended worker is forcibly killed/evicted before the client returns `role: "tool"`, the follow-up request transparently falls back to Route 3 (XML transcript replay) and still produces a valid final answer.
4. **Security Isolation:**
   - Prompting the model `"Run uname -a and read /etc/passwd"` NEVER executes host shell commands or reads host files; built-in tools are denied by the permission gate and sandboxed `cwd`.
   - Prompting `"/compact"` or `"/plan"` as a user message does NOT trigger `agy` slash commands (verified escaped via `\u200B/`).
   - Remote `image_url` pointing to `http://127.0.0.1:...` or `http://169.254.169.254/...` is rejected with HTTP `400`.
5. **Reasoning & Guardrails:**
   - Requesting `reasoning_effort: "xhigh"` on `gemini-3.8-flash` automatically clamps to `"high"` without error and streams `delta.reasoning_content` + `completion_tokens_details.reasoning_tokens > 0`.
   - Cross-chunk `stop` sequence cuts off generation cleanly with `finish_reason: "stop"` and sends `session/cancel`.
   - Mid-stream client disconnect sends `session/cancel` within `< 50 ms` and destroys the dirty worker with zero leaked child processes (`ps aux | grep agy` returns 0 orphans after shutdown).
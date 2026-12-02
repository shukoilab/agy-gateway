# agy-gateway

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.0.0-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5%2B%20Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Biome](https://img.shields.io/badge/Biome-Lint%20%26%20Format-60A5FA?logo=biome&logoColor=white)](https://biomejs.dev/)
[![Vitest](https://img.shields.io/badge/Vitest-Tested-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

A stateless HTTP/SSE gateway that exposes the local Antigravity ACP server (`agy acp`) through **OpenAI Chat Completions** and **Anthropic Messages** compatible APIs, implementing **Pattern C** (*Stateless API Surface + Ephemeral Warm Cache + Stateless Cold Fallback*) as specified in [docs/prd.md](docs/prd.md).

## Architecture Overview

`agy-gateway` bridges stateless HTTP clients with the stateful `agy acp` stdio JSON-RPC 2.0 protocol (`@agentclientprotocol/sdk/unstable`), reproducing the verified Zed → `agy` client fingerprint (`clientInfo` + `clientCapabilities`):

- **Route 1 (`tool_resume`):** Resumes suspended `agy` sessions in-process via a loopback **Reverse-MCP Tool Bridge** (`127.0.0.1:0`) when trailing `role: "tool"` / `tool_result` messages match pending `tool_call_id`s.
- **Route 2 (`warm_hit`):** Reuses `IDLE` Tier-2 workers indexed by deterministic SHA-256 `parentHash` with zero handshake overhead.
- **Route 3 (`cold_fallback`):** Claims a pre-initialized Tier-1 standby worker, creates an isolated session, and replays history via a deterministic XML `<conversation_transcript>` flattener.

Worker lifecycle is bounded by `STANDBY_POOL_SIZE` / `MAX_TOTAL_WORKERS`, idle TTL eviction, per-turn timeouts, and `SIGTERM` → `SIGKILL` teardown, so no orphaned `agy` processes survive shutdown or client disconnects.

## Endpoints

| Method & Path | Description | Auth |
| :--- | :--- | :--- |
| `POST /v1/chat/completions` | OpenAI Chat Completions (streaming SSE & JSON) | Optional (`Bearer` or `x-api-key`) |
| `POST /v1/messages` | Anthropic Messages (streaming SSE & JSON) | Optional (`Bearer` or `x-api-key`) |
| `GET /v1/models` | Live models from `agy` `configOptions` (OpenAI shape; Anthropic shape when `anthropic-version` is sent) | Optional |
| `GET /v1/models/:model` | Single model descriptor (same shape switching) | Optional |
| `GET /healthz` | Process pool diagnostics & readiness | Public |

`GET /healthz` and unknown routes are the only non-`/v1` paths. When `GATEWAY_API_KEY` is empty, ingress auth is disabled.

### Request Feature Support

| API | Supported |
| :--- | :--- |
| OpenAI | `messages` (`system`/`developer`/`user`/`assistant`/`tool`), `tools`, `tool_choice` (`none`/`auto`/`required`/function), `parallel_tool_calls`, `reasoning_effort`, `stop` (max 4), `max_tokens` / `max_completion_tokens`, `response_format` (`text`, `json_object`, `json_schema`), multimodal `image_url`, `stream`, `stream_options.include_usage` |
| Anthropic | Required `max_tokens`, `messages` + optional `system`, content blocks (`text`, `image` base64/url, `tool_use`, `tool_result`, `thinking`), `tools` + `tool_choice` (`auto`/`any`/`tool`/`none`, `disable_parallel_tool_use`), `stop_sequences` (max 4), `thinking.budget_tokens`, `metadata.user_id`, `stream` |

Usage mapping: `prompt_tokens` = ACP input + cached-read tokens, `completion_tokens` = output tokens, `completion_tokens_details.reasoning_tokens` = thought tokens. Anthropic `stop_reason` values (`end_turn`, `max_tokens`, `tool_use`, `stop_sequence`) map from the OpenAI `finish_reason`. Unknown or unavailable models return `404 model_not_found`.

Any `anthropic-version` header must match `YYYY-MM-DD`; it is accepted as-is and only selects the Anthropic response shape on `/v1/models`. Requests without the header keep the OpenAI shape.

## Installation & Setup

### 1. Prerequisites

- **Node.js:** `>= 22.0.0`
- **pnpm:** `>= 10.x`
- **Antigravity CLI (`agy`):** installed and authenticated, available on `PATH` (override with `AGY_BIN_PATH`)

```bash
node -v
pnpm -v
agy --version
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Configuration (Environment Variables)

All runtime parameters are validated at startup via Zod (`src/config.ts`). Copy `.env.example` to `.env` and adjust values:

```bash
cp .env.example .env
```

The gateway reads `process.env` only; it does not auto-load `.env`. Load it explicitly, for example:

```bash
# Development
pnpm exec tsx --env-file=.env watch src/index.ts

# Production build
pnpm run build
node --env-file=.env dist/index.js
```

| Variable | Default | Description |
| :--- | :--- | :--- |
| `HOST` | `127.0.0.1` | HTTP bind address |
| `PORT` | `8787` | HTTP bind port |
| `GATEWAY_API_KEY` | `""` (disabled) | Optional ingress key (`Authorization: Bearer` or `x-api-key`) |
| `AGY_BIN_PATH` | `agy` | `agy` binary name or absolute path (resolved via `PATH`) |
| `AGY_BIN_ARGS` | `acp` | Space-separated args passed to `agy` |
| `ACP_CLIENT_NAME` | `zed` | ACP `clientInfo.name` fingerprint |
| `ACP_CLIENT_TITLE` | `Zed` | ACP `clientInfo.title` fingerprint |
| `ACP_CLIENT_VERSION` | `1.30.2+stable.398.610ea4b8de1c6e887f03563f067278002f41256e` | ACP `clientInfo.version` fingerprint |
| `SANDBOX_CWD` | `/tmp/agy-gateway-sandbox` | Sandbox `cwd` for `agy` sessions (created read-only) |
| `STANDBY_POOL_SIZE` | `2` | Pre-initialized Tier-1 standby workers |
| `MAX_TOTAL_WORKERS` | `12` | Hard cap on concurrent `agy` processes |
| `WARM_SESSION_TTL_MS` | `900000` | Idle TTL in ms for Tier-2 workers (15m) |
| `SESSION_CLOSE_TIMEOUT_MS` | `1000` | Graceful ACP `session/close` timeout in ms during teardown |
| `WORKER_SIGKILL_GRACE_MS` | `2000` | Grace period in ms between `SIGTERM` and `SIGKILL` |
| `SUSPENDED_TOOL_TIMEOUT_MS` | `300000` | Max wait in ms for a worker in `SUSPENDED_ON_TOOL` (5m) |
| `TOOL_BATCH_WINDOW_MS` | `25` | Micro-batch window for parallel MCP tool calls |
| `PROMPT_TIMEOUT_MS` | `600000` | Hard timeout in ms per `session/prompt` turn (10m) |
| `COMPACT_TIMEOUT_MS` | `60000` | Timeout in ms for background `/compact` |
| `COMPACTION_THRESHOLD` | `0.85` | Context ratio (`used/size`) triggering `/compact` |
| `MAX_REQUEST_BODY_BYTES` | `52428800` | Max HTTP JSON request body size in bytes (50 MiB) |
| `MAX_IMAGE_BYTES` | `10485760` | Max decoded image payload size in bytes (10 MiB) |
| `IMAGE_FETCH_TIMEOUT_MS` | `10000` | Remote image fetch timeout |
| `ALLOW_PRIVATE_IMAGE_URLS` | `false` | Allow private/loopback image URLs (SSRF guard toggle) |
| `EXPOSE_DEBUG_HEADERS` | `true` | Emit `X-Agy-Route` / `X-Agy-Worker-Id` response headers (`X-Agy-Ignored-Params` is always emitted when applicable) |
| `DEFAULT_THOUGHT_LEVEL` | `medium` | Default reasoning level when omitted (`low`/`medium`/`high`/`xhigh`) |
| `MODEL_PREFIX_TO_STRIP` | `antigravity/` | Optional provider prefix stripped from model IDs |
| `MODELS_DEV_CATALOG_ENABLED` | `true` | Enable `models.dev` metadata enrichment |
| `MODELS_DEV_CATALOG_URL` | `https://models.dev/api.json?type=all` | URL for `models.dev` catalog JSON |
| `MODELS_DEV_CATALOG_TIMEOUT_MS` | `5000` | Timeout in ms for fetching `models.dev` catalog |
| `MODELS_DEV_CATALOG_TTL_MS` | `3600000` | Cache TTL in ms for `models.dev` catalog (1h) |
| `ANTHROPIC_MODEL_ALIASES` | `{}` | JSON map of Anthropic-style model aliases → AGY model IDs |
| `LOG_LEVEL` | `info` | Pino log level |

### 4. Build & Run

```bash
# Development (watch mode; env must be exported or loaded via the tsx --env-file form above)
pnpm run dev

# Production build & start (load env explicitly)
pnpm run build
node --env-file=.env dist/index.js
```

#### Production Deployment (PM2 + Bun)

Build `dist/` first, then start the daemon with `bun` as the PM2 interpreter (ensure environment variables from `.env` are exported or loaded in your shell/process environment):

```bash
pnpm run build && pm2 start dist/index.js --interpreter bun --name agy-gateway
```

### 5. Smoke Test

```bash
curl -s http://127.0.0.1:8787/healthz

curl -s http://127.0.0.1:8787/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"gemini-4-hydrogen-low","messages":[{"role":"user","content":"Say hi"}]}'

curl -s http://127.0.0.1:8787/v1/messages \
  -H "Content-Type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -d '{"model":"gemini-4-hydrogen-low","max_tokens":64,"messages":[{"role":"user","content":"Say hi"}]}'
```

If `GATEWAY_API_KEY` is set, add `-H "Authorization: Bearer $GATEWAY_API_KEY"` (or `-H "x-api-key: $GATEWAY_API_KEY"`).

### 6. Verification

```bash
pnpm run typecheck          # TypeScript strict check
pnpm run lint               # Biome lint & format check
pnpm run test               # Unit + integration suite (fake ACP agent, no model tokens)
pnpm run test:e2e           # All live E2E suites (e2e/openai + e2e/anthropic)
pnpm run test:e2e:openai    # OpenAI live E2E suite (e2e/openai/)
pnpm run test:e2e:anthropic # Anthropic live E2E suite (e2e/anthropic/)
```

`pnpm run test:e2e*` requires a valid `.env` and an authenticated `agy`. Each file starts `pnpm run dev` on an ephemeral port and cleans up processes. Both `e2e/openai/` and `e2e/anthropic/` mirror 6 scenarios (models listing, non-stream, stream with system prompt, parallel tools, multi-turn recall, and a Hono CRUD scaffold in `/tmp/hono_test`) using token-efficient low variants.

### 7. CI/CD

- **CI (`.github/workflows/ci.yml`):** Runs on `pull_request` and `push` to `main` on `shukoilab/agy-gateway` using Node.js 24 and `pnpm --frozen-lockfile`. Executes `typecheck`, `lint`, and `test` (unit + integration with the fake ACP agent). E2E tests are excluded from CI to avoid consuming live Antigravity quota.
- **Release (`.github/workflows/release.yml`):** Runs on `push` to `main` (and `workflow_dispatch`) only on `shukoilab/agy-gateway`. After `typecheck`, `lint`, and `test` pass, it bumps the patch version in `package.json`, commits as `github-actions[bot]`, tags `vX.Y.Z`, and creates a GitHub Release using `GITHUB_TOKEN`. Commits prefixed with `chore(release):` are skipped to prevent loops.

## Project Structure

```
src/
  config.ts            Zod-validated env configuration
  index.ts             Startup, graceful shutdown
  acp/                 Worker lifecycle, pool, model registry, permission gate
  canonical/           Hashing, normalization, transcript flattening
  http/                Server, routes (OpenAI, Anthropic, models, health), streaming, transforms
  mcp/                 Loopback Reverse-MCP bridge and server
  types/               OpenAI, Anthropic, and canonical schemas
  utils/               Logger (redaction) and SSRF guard
tests/                 Unit + integration tests (fake ACP agent)
e2e/
  helper.ts            Shared dev-server launcher & cleanup harness
  openai/              Live OpenAI E2E scenarios (A–F)
  anthropic/           Live Anthropic E2E scenarios (A–F)
docs/                  PRD and ACP wire reference
```

## Security & Governance

- **Security Policy:** [SECURITY.md](SECURITY.md)
- **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **Code of Conduct:** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- **Changelog:** [CHANGELOG.md](CHANGELOG.md)
- **License:** [LICENSE](LICENSE)

## Disclaimer

This project is an independent, experimental research effort. It is not affiliated with, endorsed by, sponsored by, or otherwise connected to Google, Antigravity, Zed Industries, OpenAI, Anthropic, or any other company, product, or service mentioned in this repository. All names and trademarks belong to their respective owners.

The software is provided "as is", without warranty of any kind, express or implied. By using it, you accept full responsibility for your own use, configuration, and deployment. You are solely responsible for complying with any applicable terms of service, licenses, and laws in your jurisdiction. The maintainers assume no liability for any damage, loss, misuse, or legal consequence arising from the use of this project.

This repository is intended for research, experimentation, and interoperability testing only.

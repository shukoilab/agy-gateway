# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.0.1] - 2026-12-02

### Changed
- **Documentation:** Restructured `docs/zed_agy_acp.md` with valid ATX Markdown headings and `json` fenced code blocks.
- **Documentation:** Added PM2 + Bun production deployment one-liner to `README.md`.
- **Configuration:** Tracked `.env.example` template in version control.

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

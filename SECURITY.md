# Security Policy

## Supported Versions

Security updates are provided for the latest release on the main branch.

| Version | Supported |
| :------ | :-------- |
| `4.0.x` | Yes       |

## Threat Model & Architectural Controls

`agy-gateway` acts as a stateless HTTP/SSE boundary in front of the local `agy acp` subprocess. The following controls are enforced by design:

- **Subprocess Isolation:** `agy` is spawned without `--dangerously-skip-permissions` inside a read-only sandbox working directory (`SANDBOX_CWD`).
- **Permission Gate:** All `session/request_permission` callbacks are evaluated by `src/acp/permission.ts`. Only tools attributable to the gateway's own loopback MCP bridge are permitted — the verified `agy` 1.5.29 identity (`rawInput.ServerName` equal to `MCP_BRIDGE_SERVER_NAME`, `ToolName` non-empty) or the legacy `mcp_bridge_*` name/title. Built-in host tools (`read_file`, `write_file`, `run_command`, `browser`) are denied.
- **Loopback MCP Bridge:** The reverse-MCP HTTP server binds strictly to `127.0.0.1` on an ephemeral port, rejects non-empty `Origin` headers (`403`), and authenticates each worker route with a per-worker 256-bit secret (`401`).
- **SSRF Protection:** Remote `image_url` inputs are resolved via DNS and blocked if they target private, loopback, or link-local IP ranges (unless `ALLOW_PRIVATE_IMAGE_URLS=true` is explicitly configured).
- **Ingress Authentication & Redaction:** Optional Bearer token authentication (`GATEWAY_API_KEY`) uses constant-time comparison (`timingSafeEqual`). Structured logs redact `authorization`, `gatewayApiKey`, `secret`, `workerSecret`, and `imageBase64`.

## Reporting a Vulnerability

Please **do not** open a public issue for security vulnerabilities.

Report suspected vulnerabilities privately using the repository's **Private Security Advisory** feature. Include:

1. A clear description of the vulnerability and affected component.
2. Steps to reproduce or a minimal proof-of-concept.
3. Potential impact and any suggested remediation.

The project maintainers will acknowledge receipt and coordinate a fix before public disclosure.

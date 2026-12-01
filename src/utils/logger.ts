import pino from "pino";

/**
 * @purpose Structured JSON logger factory with automatic redaction of sensitive fields.
 * @rationale Ensures observability with correlation IDs while preventing accidental leakage of API keys, MCP secrets, or raw image payloads.
 * @param level Pino log level.
 * @returns Configured pino.Logger instance.
 * @invariants Never logs authorization headers, gatewayApiKey, or raw base64 image data.
 */
export function createLogger(level: string = "info"): pino.Logger {
  return pino({
    level,
    redact: {
      paths: [
        "req.headers.authorization",
        "headers.authorization",
        "gatewayApiKey",
        "secret",
        "workerSecret",
        "imageBase64",
      ],
      censor: "[REDACTED]",
    },
    base: { service: "agy-gateway" },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

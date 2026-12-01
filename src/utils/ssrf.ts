import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * @purpose Error thrown when a remote URL targets a forbidden private, loopback, or link-local address.
 * @invariants Always maps to HTTP 400 invalid_request_error at the API boundary.
 */
export class SsrfBlockedError extends Error {
  public readonly statusCode = 400;
  public readonly code = "invalid_request";

  constructor(message: string) {
    super(message);
    this.name = "SsrfBlockedError";
  }
}

/**
 * @purpose Determine whether an IPv4 or IPv6 address belongs to a private, loopback, link-local, or reserved range.
 * @param ip Normalized IPv4 or IPv6 address string.
 * @returns True if the IP is non-public and must be blocked.
 * @invariants O(1) time/space; handles IPv4-mapped IPv6 addresses (::ffff:x.x.x.x).
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();

  if (normalized.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(normalized.slice(7));
  }

  const version = isIP(normalized);
  if (version === 4) {
    const parts = normalized.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (version === 6) {
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // fc00::/7 ULA
    if (
      normalized.startsWith("fe8") ||
      normalized.startsWith("fe9") ||
      normalized.startsWith("fea") ||
      normalized.startsWith("feb")
    ) {
      return true; // fe80::/10 link-local
    }
    if (normalized.startsWith("ff")) return true; // ff00::/8 multicast
    return false;
  }

  return true;
}

/**
 * @purpose Validate a remote image URL and resolve its DNS records to block SSRF targets.
 * @param rawUrl User-supplied URL string.
 * @param allowPrivate When true, skips private IP blocking (for explicit local dev/testing).
 * @returns Parsed URL object if safe.
 * @throws SsrfBlockedError if scheme is not http/https or any resolved IP is private/reserved.
 * @invariants Resolves all A/AAAA records before allowing outbound fetch.
 */
export async function assertSafeRemoteUrl(rawUrl: string, allowPrivate: boolean): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SsrfBlockedError(`Invalid image URL: ${rawUrl}`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new SsrfBlockedError(`Unsupported image URL protocol: ${parsed.protocol}`);
  }

  if (allowPrivate) {
    return parsed;
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    throw new SsrfBlockedError(`Blocked private/loopback hostname: ${hostname}`);
  }

  if (isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new SsrfBlockedError(`Blocked private/reserved IP address: ${hostname}`);
    }
    return parsed;
  }

  const records = await lookup(hostname, { all: true });
  if (records.length === 0) {
    throw new SsrfBlockedError(`DNS lookup returned no addresses for ${hostname}`);
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new SsrfBlockedError(
        `Blocked private/reserved resolved IP ${rec.address} for ${hostname}`,
      );
    }
  }

  return parsed;
}

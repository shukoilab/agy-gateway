import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const EPHEMERAL_HMAC_KEY = randomBytes(32);

/**
 * @purpose Compare two secret strings in constant time without leaking length or content.
 * @rationale Hashing both inputs with an ephemeral per-process HMAC-SHA256 key produces fixed 32-byte digests, eliminating early-exit length timing side channels.
 * @param a First secret string.
 * @param b Second secret string.
 * @returns True if `a === b`, false otherwise.
 * @invariants Fixed 32-byte timingSafeEqual comparison; O(len(a) + len(b)) time, O(1) memory.
 */
export function constantTimeEquals(a: string, b: string): boolean {
  const digestA = createHmac("sha256", EPHEMERAL_HMAC_KEY).update(a, "utf8").digest();
  const digestB = createHmac("sha256", EPHEMERAL_HMAC_KEY).update(b, "utf8").digest();
  return timingSafeEqual(digestA, digestB);
}

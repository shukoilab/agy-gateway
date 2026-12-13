import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SentencePieceProcessor } from "@sctg/sentencepiece-js";

/**
 * @purpose Exact Gemini token counts from Google's published `gemma3` SentencePiece model, so
 *   reported `usage` does not depend on `agy`'s counters.
 * @rationale Verified live (2026-12-13): `agy` 1.5.25 reported `cachedReadTokens` 147,158 as the
 *   whole session's cache volume, `inputTokens` 252,041 on a 1,048,576 window, and 3,211,552
 *   cached tokens on one turn, while the same worker's `usage_update` tracked 129,175. The model
 *   file, URL and SHA-256 are copied verbatim from `google-genai` 3.9.0
 *   (`_local_tokenizer_loader.py`), the same artifact the reference implementation counts with;
 *   a live comparison there matched `usage_metadata` exactly for English, Indonesian, code and
 *   emoji text.
 * @invariants Loading is attempted once per process and never throws into a request path; when
 *   that fails, `countTokens` returns `null` and callers fall back to the character estimate.
 */
const MODEL_URL =
  "https://raw.githubusercontent.com/google/gemma_pytorch/014acb7ac4563a5f77c76d7ff98f31b568c16508/tokenizer/gemma3_cleaned_262144_v2.spiece.model";
const MODEL_SHA256 = "1299c11d7cf632ef3b4e11937501358ada021bbdf7c47638d13c0ee982f2e79c";

let processor: SentencePieceProcessor | null = null;
let ready: Promise<void> | null = null;

/**
 * @purpose Start loading the tokenizer in the background so the first request does not pay for it.
 * @returns A promise that settles when loading finished (successfully or not); never rejects.
 */
export function warmupTokenCount(): Promise<void> {
  return ensureTokenizer();
}

/**
 * @purpose Await the one-time tokenizer load before a response is finalized.
 * @returns A promise that settles when loading finished; never rejects.
 */
export function ensureTokenizer(): Promise<void> {
  ready ??= loadTokenizer().catch(() => {
    // Cached as a resolved no-op: the fallback estimate keeps requests working offline.
  });
  return ready;
}

/**
 * @purpose Count text the way Gemini does, without a network token-count call per request.
 * @param text Visible prompt, completion or thought text.
 * @returns Token count, or `null` when the tokenizer is unavailable.
 */
export function countTokens(text: string): number | null {
  if (processor === null) return null;
  try {
    return processor.encodeIds(text).length;
  } catch {
    return null;
  }
}

async function loadTokenizer(): Promise<void> {
  const dir = join(tmpdir(), "agy-gateway-tokenizer");
  const path = join(dir, `${MODEL_SHA256}.spiece.model`);
  if (!(await hasExpectedHash(path))) {
    const downloaded = await downloadModel();
    await mkdir(dir, { recursive: true });
    const tmp = `${path}.${process.pid}.tmp`;
    await writeFile(tmp, downloaded);
    await rename(tmp, path);
  }
  const loaded = new SentencePieceProcessor();
  await loaded.load(path);
  processor = loaded;
}

async function hasExpectedHash(path: string): Promise<boolean> {
  try {
    const bytes = await readFile(path);
    return createHash("sha256").update(bytes).digest("hex") === MODEL_SHA256;
  } catch {
    return false;
  }
}

async function downloadModel(): Promise<Buffer> {
  const response = await fetch(MODEL_URL);
  if (!response.ok) {
    throw new Error(`tokenizer download failed: HTTP ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (hash !== MODEL_SHA256) {
    throw new Error(`tokenizer download corrupted: sha256 ${hash}`);
  }
  return bytes;
}

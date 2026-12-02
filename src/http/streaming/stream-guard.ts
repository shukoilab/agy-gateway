import { createIncrementalCounter, type IncrementalTokenCounter } from "gpt-tokenizer";

/**
 * @purpose Sliding-window stop-sequence detector and max_tokens output guard.
 * @rationale ACP `agent_message_chunk` delivers arbitrary token splits; a stop sequence may span across chunks. Holding back `maxStopLen - 1` characters guarantees we never leak a stop sequence to the client. Token counting uses one incremental counter per turn instead of re-encoding the whole emitted text per chunk (verified exact, unlike per-chunk summation).
 * @invariants O(1) amortized token accounting per chunk; never emits text after a stop or max_tokens trigger.
 */

export interface GuardResult {
  emitText: string;
  triggered: "stop" | "length" | null;
  matchedStopSequence?: string | null;
}

export class StreamGuard {
  private readonly stopSequences: string[];
  private readonly maxHoldback: number;
  private readonly maxOutputTokens: number | null;
  private pendingBuffer = "";
  /** Number of characters accepted into `counter` so far (the emitted text length). */
  private emittedLength = 0;
  private triggered: "stop" | "length" | null = null;
  private matchedStopSequence: string | null = null;
  /**
   * Exact incremental token counter over the emitted text (`null` when no limit is configured).
   * `disallowedSpecial: new Set()` is required: input is model output, and the default policy throws
   * on `<|...|>` sequences mid-stream (verified against gpt-tokenizer 4.1.2).
   */
  private readonly counter: IncrementalTokenCounter | null;

  constructor(stopSequences: string[], maxOutputTokens: number | null) {
    this.stopSequences = stopSequences.filter((s) => s.length > 0);
    this.maxHoldback =
      this.stopSequences.length > 0 ? Math.max(...this.stopSequences.map((s) => s.length)) - 1 : 0;
    this.maxOutputTokens = maxOutputTokens;
    this.counter =
      maxOutputTokens === null ? null : createIncrementalCounter({ disallowedSpecial: new Set() });
  }

  /**
   * @purpose Process an incoming text chunk through the stop-sequence and max_tokens guards.
   * @param chunk Incoming text delta.
   * @returns Safe text to emit now and whether a cutoff was triggered.
   */
  public push(chunk: string): GuardResult {
    if (this.triggered !== null || chunk.length === 0) {
      return { emitText: "", triggered: this.triggered };
    }

    this.pendingBuffer += chunk;

    // 1. Check earliest stop sequence match
    if (this.stopSequences.length > 0) {
      let earliestIdx = -1;
      let earliestSeq: string | null = null;
      for (const seq of this.stopSequences) {
        const idx = this.pendingBuffer.indexOf(seq);
        if (idx !== -1 && (earliestIdx === -1 || idx < earliestIdx)) {
          earliestIdx = idx;
          earliestSeq = seq;
        }
      }
      if (earliestIdx !== -1) {
        const beforeStop = this.pendingBuffer.slice(0, earliestIdx);
        this.pendingBuffer = "";
        this.triggered = "stop";
        this.matchedStopSequence = earliestSeq;
        const limited = this.applyTokenLimit(beforeStop, "stop");
        return { ...limited, matchedStopSequence: this.matchedStopSequence };
      }
    }

    // 2. Flush safe prefix beyond holdback window
    const safeLen = Math.max(0, this.pendingBuffer.length - this.maxHoldback);
    if (safeLen === 0) {
      return { emitText: "", triggered: null };
    }

    const safePrefix = this.pendingBuffer.slice(0, safeLen);
    this.pendingBuffer = this.pendingBuffer.slice(safeLen);
    return this.applyTokenLimit(safePrefix, null);
  }

  /**
   * @purpose Flush any remaining held-back characters on natural `end_turn`.
   * @returns Remaining safe text and whether max_tokens was reached.
   */
  public flush(): GuardResult {
    if (this.triggered !== null) {
      this.pendingBuffer = "";
      return { emitText: "", triggered: this.triggered };
    }
    const remaining = this.pendingBuffer;
    this.pendingBuffer = "";
    if (remaining.length === 0) {
      return { emitText: "", triggered: null };
    }
    return this.applyTokenLimit(remaining, null);
  }

  private applyTokenLimit(candidate: string, pendingTrigger: "stop" | null): GuardResult {
    const counter = this.counter;
    const limit = this.maxOutputTokens;
    if (counter === null || limit === null || candidate.length === 0) {
      return { emitText: candidate, triggered: pendingTrigger };
    }

    if (counter.count() >= limit) {
      this.triggered = "length";
      return { emitText: "", triggered: "length" };
    }

    if (counter.append(candidate) <= limit) {
      this.emittedLength += candidate.length;
      return { emitText: candidate, triggered: pendingTrigger };
    }

    // Roll the append back, then find the largest character prefix that fits (binary search).
    counter.applyEdit(this.emittedLength, candidate.length, "");
    let low = 0;
    let high = candidate.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      const probe = counter.append(candidate.slice(0, mid));
      counter.applyEdit(this.emittedLength, mid, "");
      if (probe <= limit) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }

    const allowed = candidate.slice(0, low);
    counter.append(allowed);
    this.emittedLength += allowed.length;
    this.triggered = "length";
    return { emitText: allowed, triggered: "length" };
  }
}

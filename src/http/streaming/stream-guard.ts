import { encode } from "gpt-tokenizer";

/**
 * @purpose Sliding-window stop-sequence detector and max_tokens output guard.
 * @rationale ACP `agent_message_chunk` delivers arbitrary token splits; a stop sequence may span across chunks. Holding back `maxStopLen - 1` characters guarantees we never leak a stop sequence to the client.
 * @invariants O(N) in chunk length; never emits text after a stop or max_tokens trigger.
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
  private emittedText = "";
  private triggered: "stop" | "length" | null = null;
  private matchedStopSequence: string | null = null;

  constructor(stopSequences: string[], maxOutputTokens: number | null) {
    this.stopSequences = stopSequences.filter((s) => s.length > 0);
    this.maxHoldback =
      this.stopSequences.length > 0 ? Math.max(...this.stopSequences.map((s) => s.length)) - 1 : 0;
    this.maxOutputTokens = maxOutputTokens;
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
    if (this.maxOutputTokens === null || candidate.length === 0) {
      this.emittedText += candidate;
      return { emitText: candidate, triggered: pendingTrigger };
    }

    const currentTokens = encode(this.emittedText).length;
    if (currentTokens >= this.maxOutputTokens) {
      this.triggered = "length";
      return { emitText: "", triggered: "length" };
    }

    const nextText = this.emittedText + candidate;
    const nextTokens = encode(nextText);
    if (nextTokens.length <= this.maxOutputTokens) {
      this.emittedText = nextText;
      return { emitText: candidate, triggered: pendingTrigger };
    }

    // Binary search / slice character boundary to fit within maxOutputTokens
    let low = 0;
    let high = candidate.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (encode(this.emittedText + candidate.slice(0, mid)).length <= this.maxOutputTokens) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }

    const allowed = candidate.slice(0, low);
    this.emittedText += allowed;
    this.triggered = "length";
    return { emitText: allowed, triggered: "length" };
  }
}

/** Process-wide receipts. Keep in-flight IDs pinned, even during a socket swap. */
export class MessageReceipts {
  private pending = new Set<string>();
  private completed = new Map<string, number>();
  private ttlMs: number;
  private limit: number;
  private clock: () => number;
  constructor(ttlMs = 6 * 60 * 60 * 1000, limit = 50000, clock = Date.now) { this.ttlMs = ttlMs; this.limit = limit; this.clock = clock; }
  private prune(now: number) {
    for (const [key, time] of this.completed) {
      if (now - time < this.ttlMs && this.completed.size <= this.limit) break;
      this.completed.delete(key);
    }
  }
  claim(chat: string, id: string): (() => void) | undefined {
    const key = JSON.stringify([chat, id]);
    const now = this.clock();
    this.prune(now);
    if (this.pending.has(key) || this.completed.has(key)) return undefined;
    this.pending.add(key);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (!this.pending.delete(key)) return;
      const finished = this.clock();
      this.completed.set(key, finished);
      this.prune(finished);
    };
  }
}
/** Track our outgoing IDs before transmission, not after the server acknowledges. */
export class OutgoingReceipts {
  private ids = new Map<string, number>();
  private ttlMs: number;
  private limit: number;
  private clock: () => number;
  constructor(ttlMs = 6 * 60 * 60 * 1000, limit = 50000, clock = Date.now) { this.ttlMs = ttlMs; this.limit = limit; this.clock = clock; }
  add(id: string) {
    const now = this.clock();
    this.ids.delete(id);
    this.ids.set(id, now);
    for (const [key, time] of this.ids) {
      if (now - time < this.ttlMs && this.ids.size <= this.limit) break;
      this.ids.delete(key);
    }
  }
  has(id: string): boolean {
    const time = this.ids.get(id);
    if (time === undefined) return false;
    if (this.clock() - time < this.ttlMs) return true;
    this.ids.delete(id);
    return false;
  }
}
/** An image with the complete text as caption needs no second identical text reply. */
export function captionCoversReply(caption: string, text: string): boolean {
  return caption.trim() === text.trim();
}

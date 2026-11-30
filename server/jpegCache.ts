import { createHash } from 'node:crypto';
/** Byte-bounded cache keyed by exact image content and compression settings. */
export class JpegCache {
  private entries = new Map<string, Buffer>();
  private pending = new Map<string, Promise<Buffer>>();
  private size = 0;
  private maxBytes: number; private maxEntries: number;
  constructor(maxBytes = 8 * 1024 * 1024, maxEntries = 96) { this.maxBytes=maxBytes; this.maxEntries=maxEntries; }
  async get(bytes: Buffer, variant: string, encode: () => Promise<Buffer>): Promise<Buffer> {
    const key = variant + ':' + createHash('sha256').update(bytes).digest('hex');
    const hit = this.entries.get(key);
    if (hit) { this.entries.delete(key); this.entries.set(key,hit); return hit; }
    const active = this.pending.get(key); if(active) return active;
    const task = Promise.resolve().then(encode).then(out => {
      if(out.length <= this.maxBytes && out[0]===255 && out[1]===216 && out[2]===255) {
        this.entries.set(key,out); this.size+=out.length;
        while(this.size>this.maxBytes || this.entries.size>this.maxEntries) {
          const oldest=this.entries.keys().next().value!; this.size-=this.entries.get(oldest)!.length; this.entries.delete(oldest);
        }
      }
      return out;
    }).finally(()=>this.pending.delete(key));
    this.pending.set(key,task); return task;
  }
}

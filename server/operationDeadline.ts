// Timeouts bound the caller's wait; they do not cancel the original operation.
export class OperationTimeout extends Error {
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms}ms`);
    this.name = 'OperationTimeout';
  }
}
export function withDeadline<T>(run: () => Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new OperationTimeout(label, ms)), ms);
  });
  return Promise.race([Promise.resolve().then(run), timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export class CommandQueueBusy extends Error {
  constructor() { super('Previous request is still running. Try again shortly.'); this.name = 'CommandQueueBusy'; }
}
type Waiter = { start: () => void; timer: ReturnType<typeof setTimeout> };
type Lane = { running: boolean; waiting: Waiter[] };

// Bound waiting requests without releasing a running command that may still
// modify cards or balances. Expired requests never execute later.
export function createSerialQueue(waitMs = 20000, maxWaiting = 16) {
  const lanes = new Map<string, Lane>();
  return function enqueue<T>(key: string, run: () => Promise<T>): Promise<T> {
    let lane = lanes.get(key);
    if (!lane) { lane = { running: false, waiting: [] }; lanes.set(key, lane); }
    const current = lane;
    if (current.running && current.waiting.length >= maxWaiting) return Promise.reject(new CommandQueueBusy());
    return new Promise<T>((resolve, reject) => {
      const start = () => {
        current.running = true;
        const finish = () => {
          const next = current.waiting.shift();
          if (next) { clearTimeout(next.timer); next.start(); }
          else { current.running = false; if (lanes.get(key) === current) lanes.delete(key); }
        };
        void Promise.resolve().then(run).then(
          value => { resolve(value); finish(); },
          error => { reject(error); finish(); },
        );
      };
      if (!current.running) { start(); return; }
      const waiter: Waiter = { start, timer: setTimeout(() => {
        const index = current.waiting.indexOf(waiter);
        if (index !== -1) { current.waiting.splice(index, 1); reject(new CommandQueueBusy()); }
      }, waitMs) };
      current.waiting.push(waiter);
    });
  };
}

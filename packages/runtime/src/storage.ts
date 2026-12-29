import type { GameStorage } from "./index.js";

/** Preload once, then read synchronously. A null value removes a key.
 * Await flush() before claiming that asynchronous writes have been persisted. */
export function createStorage(
  initial: Readonly<Record<string, string>> = {},
  write?: (key: string, value: string | null) => void | PromiseLike<unknown>,
): GameStorage & { flush(): Promise<void> } {
  const records = new Map(Object.entries(initial));
  const pending = new Map<string, string | null>();
  let writing: Promise<{ error: unknown } | undefined> | undefined;

  async function drain(first?: PromiseLike<unknown>) {
    try {
      for (const [key, value] of pending) {
        await (first ?? write?.(key, value));
        first = undefined;
        // A score can change many times during one write. Send its latest
        // value at the back of the queue so other records get a turn.
        const latest = pending.get(key)!;
        pending.delete(key);
        if (latest !== value) pending.set(key, latest);
      }
      writing = undefined;
    } catch (error) {
      // Leave the failed key first. In particular, don't run a migration's
      // delete before the replacement bookmark is durable.
      return { error };
    }
  }

  function change(key: string, value: string | null) {
    if (pending.size) pending.set(key, value);
    else {
      // A synchronous rejection must leave the previous cached value intact.
      const result = write?.(key, value);
      if (result && typeof result.then === "function") {
        pending.set(key, value);
        writing = drain(result);
      }
    }
    if (value === null) records.delete(key);
    else records.set(key, value);
  }

  return {
    getItem: key => records.get(key) ?? null,
    setItem: change,
    removeItem: key => change(key, null),
    async flush() {
      if (!writing && pending.size) writing = drain();
      const active = writing;
      const failure = await active;
      if (failure) {
        // All current callers see the failure. A later flush retries the queue.
        if (writing === active) writing = undefined;
        throw failure.error;
      }
    },
  };
}

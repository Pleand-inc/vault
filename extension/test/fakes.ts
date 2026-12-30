import type { Bytes } from "chrome-vault/src/crypto";
import type { Channel } from "chrome-vault/src/share";

export class Lane {
  private readonly frames = new Array<Bytes>();
  private readonly readers = new Array<(bytes: Bytes) => void>();

  put(bytes: Bytes) {
    const reader = this.readers.shift();
    if (reader) reader(bytes);
    else this.frames.push(bytes);
  }

  take() {
    const frame = this.frames.shift();
    if (frame) return Promise.resolve(frame);
    return new Promise<Bytes>((resolve) => this.readers.push(resolve));
  }
}

export const endOf = (incoming: Lane, outgoing: Lane) =>
  ({
    send: async (bytes: Bytes) => outgoing.put(bytes),
    recv: () => incoming.take(),
  }) satisfies Channel;

export class NativePort {
  readonly posted = new Array<unknown>();
  disconnected = false;
  refusesMessages = false;
  deliver: (message: unknown) => void = () => undefined;
  drop: () => void = () => undefined;
  onPost: (message: unknown) => void = () => undefined;
  readonly onMessage = {
    addListener: (listener: (message: unknown) => void) => {
      this.deliver = listener;
    },
  };
  readonly onDisconnect = {
    addListener: (listener: () => void) => {
      this.drop = listener;
    },
  };

  postMessage(message: unknown) {
    if (this.refusesMessages)
      throw new Error("Attempting to use a disconnected port object");
    this.posted.push(message);
    this.onPost(message);
  }

  disconnect() {
    this.disconnected = true;
  }
}

export function storageArea() {
  const data = new Map<string, unknown>();
  return {
    data,
    async get(key: string | null) {
      return Object.fromEntries(
        [...data].filter(([name]) => key === null || name === key),
      );
    },
    async set(items: Record<string, unknown>) {
      for (const [key, value] of Object.entries(items)) data.set(key, value);
    },
    async remove(key: string) {
      data.delete(key);
    },
  };
}

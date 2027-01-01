const { subtle } = globalThis.crypto;
const underWay = new Set<object>();

async function whileUnderWay<Made>(act: () => Promise<Made>) {
  const started = {};
  underWay.add(started);
  try {
    return await act();
  } finally {
    underWay.delete(started);
  }
}

function follow(name: string, act: unknown) {
  if (name !== "constructor" && typeof act === "function")
    Object.defineProperty(subtle, name, {
      value: (...given: unknown[]) =>
        whileUnderWay(() =>
          Promise.resolve<unknown>(Reflect.apply(act, subtle, given)),
        ),
    });
}

for (const name of Object.getOwnPropertyNames(SubtleCrypto.prototype))
  follow(name, Reflect.get(subtle, name));

export const isEncryptionUnderWay = () => underWay.size > 0;

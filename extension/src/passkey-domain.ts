import { serverOfThisDevice } from "chrome-vault/src/this-device";

export async function passkeyDomainOfThisDevice() {
  const server = await serverOfThisDevice();
  return server?.passkeyDomain ?? null;
}

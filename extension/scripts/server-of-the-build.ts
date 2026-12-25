import { serverNamedByABuild } from "chrome-vault/src/server-settings";

const variableOfTheServer = "VAULT_SERVER_ADDRESS";

export function serverIn(environment: NodeJS.ProcessEnv) {
  const address = environment[variableOfTheServer];
  if (address === undefined) return null;
  const read = serverNamedByABuild.safeParse({ address });
  if (read.success) return read.data;
  throw new Error(`빌드할 수 없습니다: ${variableOfTheServer}`);
}

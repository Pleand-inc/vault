import { settingsOfTheServer } from "chrome-vault/src/server-settings";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";

const variablesOfTheServer = {
  address: "VAULT_SERVER_ADDRESS",
  mailDomain: "VAULT_MAIL_DOMAIN",
  passkeyDomain: "VAULT_PASSKEY_DOMAIN",
} as const satisfies Record<keyof SettingsOfTheServer, string>;

const namesOfTheVariables = Object.values(variablesOfTheServer);

export function serverIn(environment: NodeJS.ProcessEnv) {
  const missing = namesOfTheVariables.filter(
    (variable) => environment[variable] === undefined,
  );
  if (missing.length === namesOfTheVariables.length) return null;
  if (missing.length > 0)
    throw new Error(
      `빌드할 수 없습니다: 서버의 값은 함께 정하거나 하나도 정하지 않습니다. 정하지 않은 값: ${missing.join(", ")}`,
    );
  const read = settingsOfTheServer.safeParse({
    address: environment[variablesOfTheServer.address],
    mailDomain: environment[variablesOfTheServer.mailDomain],
    passkeyDomain: environment[variablesOfTheServer.passkeyDomain],
  });
  if (read.success) return read.data;
  const refused = Object.entries(variablesOfTheServer)
    .filter(([setting]) =>
      read.error.issues.some((issue) => issue.path[0] === setting),
    )
    .map(([, variable]) => variable);
  throw new Error(`빌드할 수 없습니다: ${refused.join(", ")}`);
}

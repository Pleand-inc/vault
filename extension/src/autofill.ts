import type { Entry } from "chrome-vault/src/vault";

export type FillReason =
  | "origin-changed"
  | "no-password-field"
  | "no-fields"
  | "new-password-alone";

export type FillResult =
  | { ok: true; filledUsername: boolean; filledPassword: boolean }
  | { ok: false; reason: FillReason };

interface LoginOfAFill extends Required<Pick<Entry, "username" | "password">> {
  kind: VaultKindOfALogin;
}

export const fillTheNewPassword = (expectedOrigin: string, password: string) =>
  location.origin === expectedOrigin &&
  globalThis.vaultFillTheNewPassword?.(password) === true;

export function fillCredentials(
  expectedOrigin: string,
  { username, password, kind }: LoginOfAFill,
  askedBy: VaultAskerOfAFill,
) {
  if (location.origin !== expectedOrigin)
    return { ok: false, reason: "origin-changed" } satisfies FillResult;

  const fields = globalThis.vaultFieldsOfAFill?.(kind, askedBy);
  if (fields === undefined) return null;
  if (fields === "new-password-alone")
    return { ok: false, reason: fields } satisfies FillResult;

  const valueProperty = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  );
  const setValueAsTyped = (el: HTMLInputElement, value: string) => {
    el.focus();
    if (valueProperty?.set === undefined)
      throw new TypeError("HTMLInputElement.prototype.value has no setter");
    valueProperty.set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const usernameField = username ? fields.username : undefined;
  const passwordFields = password ? fields.passwords : [];
  if (!usernameField && passwordFields.length === 0)
    return {
      ok: false,
      reason:
        username || fields.passwords.length > 0
          ? "no-fields"
          : "no-password-field",
    } satisfies FillResult;
  if (usernameField) setValueAsTyped(usernameField, username);
  for (const field of passwordFields) setValueAsTyped(field, password);
  return {
    ok: true,
    filledUsername: usernameField !== undefined,
    filledPassword: passwordFields.length > 0,
  } satisfies FillResult;
}

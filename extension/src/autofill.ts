export type FillReason = "origin-changed" | "no-password-field" | "no-fields";

export type FillResult =
  | { ok: true; filledUsername: boolean; filledPassword: boolean }
  | { ok: false; reason: FillReason };

export const fillTheNewPassword = (expectedOrigin: string, password: string) =>
  location.origin === expectedOrigin &&
  globalThis.vaultFillTheNewPassword?.(password) === true;

export function fillCredentials(
  expectedOrigin: string,
  username: string,
  password: string,
) {
  if (location.origin !== expectedOrigin)
    return { ok: false, reason: "origin-changed" } satisfies FillResult;

  const usableInputs = new Set(
    [...document.querySelectorAll("input")].filter(
      (el) =>
        !el.disabled &&
        !el.readOnly &&
        el.getClientRects().length > 0 &&
        getComputedStyle(el).visibility !== "hidden",
    ),
  );
  const usable = (el: HTMLInputElement) => usableInputs.has(el);
  const textLike = new Set(["text", "email", "tel"]);
  const usernameAutocomplete = /\busername\b/;
  const saysUsername = (el: HTMLInputElement) =>
    usernameAutocomplete.test(el.autocomplete);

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

  const passwordField = [
    ...document.querySelectorAll<HTMLInputElement>('input[type="password"]'),
  ].find(usable);
  if (!passwordField) {
    if (!username)
      return { ok: false, reason: "no-password-field" } satisfies FillResult;
    const candidates = [...document.querySelectorAll("input")].filter(
      (el) => textLike.has(el.type) && usable(el),
    );
    const usernameField =
      candidates.find(saysUsername) ??
      candidates.find((el) => el.type === "email") ??
      (candidates.length === 1 ? candidates[0] : undefined);
    if (!usernameField)
      return { ok: false, reason: "no-fields" } satisfies FillResult;
    setValueAsTyped(usernameField, username);
    return {
      ok: true,
      filledUsername: true,
      filledPassword: false,
    } satisfies FillResult;
  }

  const scope = passwordField.form ?? document;
  const before = [...scope.querySelectorAll("input")].filter(
    (el) =>
      textLike.has(el.type) &&
      usable(el) &&
      el.compareDocumentPosition(passwordField) &
        Node.DOCUMENT_POSITION_FOLLOWING,
  );
  const usernameField = before.find(saysUsername) ?? before.at(-1);

  const fillUsername = Boolean(usernameField && username);
  if (!fillUsername && !password)
    return { ok: false, reason: "no-fields" } satisfies FillResult;
  if (usernameField && username) setValueAsTyped(usernameField, username);
  if (password) setValueAsTyped(passwordField, password);
  return {
    ok: true,
    filledUsername: fillUsername,
    filledPassword: Boolean(password),
  } satisfies FillResult;
}

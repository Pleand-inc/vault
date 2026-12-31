import { accountsWithSettings } from "chrome-vault/options/accounts-with-settings";
import { CardOfTheChangedSettings } from "chrome-vault/options/card-of-the-changed-settings";
import { CardOfTheSitesNotAsked } from "chrome-vault/options/card-of-the-sites-not-asked";
import { titleOfThePage as titleOfTheAccount } from "chrome-vault/src/account-words";
import {
  lastApply,
  needsToken,
  requestApply,
  requestStatus,
  summary,
} from "chrome-vault/src/app-update";
import type { AppUpdateStatus } from "chrome-vault/src/app-update";
import { authenticatorOfTheBrowser } from "chrome-vault/src/authenticator";
import type { Bytes } from "chrome-vault/src/crypto";
import { ConflictError, HostUnavailableError } from "chrome-vault/src/host";
import {
  minutesUntilTheLock,
  partOfADate,
  port as portKind,
} from "chrome-vault/src/kinds-of-numbers";
import type { PartOfADate, Port } from "chrome-vault/src/kinds-of-numbers";
import { nameOfThisDevice } from "chrome-vault/src/name-of-a-device";
import { passkeyDomainOfThisDevice } from "chrome-vault/src/passkey-domain";
import * as words from "chrome-vault/src/passkey-words";
import {
  addAPasskey,
  cardOfThePasskeysOf,
  drawANewRecoveryKey,
  drawAVaultWithAPasskey,
  openWithAPasskey,
  removeAPasskey,
  removeTheMasterPassword,
} from "chrome-vault/src/passkeys";
import type {
  PageOfAnOpenVault,
  RowOfAPasskey,
  Step,
} from "chrome-vault/src/passkeys";
import { PasskeysOfTheAccount } from "chrome-vault/src/passkeys-of-the-account";
import { questionOfThePage } from "chrome-vault/src/question";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import { drawTheSetupWithAPasskey } from "chrome-vault/src/setup-with-a-passkey";
import { formatSas } from "chrome-vault/src/share";
import type { ShareState } from "chrome-vault/src/share-agent";
import {
  onShareState,
  shareCall,
  shareCallForState,
  shareDevices,
  shareDiscover,
} from "chrome-vault/src/share-client";
import {
  forgetTheAgreementsOf,
  getSessionDek,
  loadLegacyVault,
  loadSettings,
  loadVault,
  lock,
  onLockStateChange,
  readVaultFile,
  removeLegacyVault,
  saveSettings,
  unlockSession,
  updateTheVaultOf,
  writeVaultFile,
} from "chrome-vault/src/store";
import { storageOf, wayToAServer } from "chrome-vault/src/this-device";
import {
  $,
  h,
  armedClick,
  busy,
  copyText,
  download,
  errorMessage,
  requiredElement,
  showMessage,
  toast,
} from "chrome-vault/src/ui";
import type { MessageKind } from "chrome-vault/src/ui";
import {
  WrongSecretError,
  changePassword,
  checkPasswordPolicy,
  createVault,
  hasMasterPassword,
  recoverWithRecoveryKey,
  rotateRecoveryKey,
  unlockWithEither,
  unlockWithPassword,
  usablePasskeysOf,
  validateVault,
} from "chrome-vault/src/vault";
import type { Vault } from "chrome-vault/src/vault";
import {
  pageOfTheAccount,
  pageOfTheAccountWith,
} from "chrome-vault/src/way-to-the-account";
import { plain } from "code-checks/values/kind";

declare global {
  interface Window {
    showDirectoryPicker?(options?: {
      id?: string;
      mode?: "read" | "readwrite";
      startIn?: string;
    }): Promise<FileSystemDirectoryHandle>;
  }
}

type State = "disconnected" | "none" | "locked" | "unlocked";

interface PageMessage {
  text: string;
  kind: MessageKind;
}

interface PendingSave {
  recoveryKey: string;
  vaultId: string;
  commit: () => Promise<PageMessage>;
  leftByACancel?: string;
}

interface PendingCard extends PendingSave {
  title: string;
  intro: string;
}

let pending: PendingSave | undefined;

let lastReadVault: Vault | undefined;

const question = questionOfThePage();

const input = (selector: string) => requiredElement(HTMLInputElement, selector);
const button = (selector: string) =>
  requiredElement(HTMLButtonElement, selector);
const select = (selector: string) =>
  requiredElement(HTMLSelectElement, selector);
const form = (selector: string) => requiredElement(HTMLFormElement, selector);

async function requireVault() {
  const vault = await loadVault();
  if (!vault) throw new Error("금고 파일이 없어요. 화면을 새로고침해 주세요");
  return vault;
}

async function currentState() {
  try {
    const { vault, location } = await readVaultFile();
    lastReadVault = vault ?? undefined;
    $("#location").textContent = `금고 파일: ${location}`;
    if (!vault) return "none" satisfies State;
    return (await getSessionDek())
      ? ("unlocked" satisfies State)
      : ("locked" satisfies State);
  } catch (err) {
    if (!(err instanceof HostUnavailableError)) throw err;
    lastReadVault = undefined;
    $("#location").textContent = "";
    $("#connect-detail").textContent = err.detail ?? "";
    return "disconnected" satisfies State;
  }
}

const STATUS_LABEL = {
  disconnected: "연결 안 됨",
  none: "금고 없음",
  locked: "잠김",
  unlocked: "열림",
} satisfies Record<State, string>;

function situationsOf(state: State) {
  if (!lastReadVault) return [state];
  const having = hasMasterPassword(lastReadVault) ? "with" : "without";
  return [state, `${state}-${having}-password` as const];
}

function renderTheParts(state: State) {
  const situations = new Set<string>(situationsOf(state));
  for (const part of document.querySelectorAll<HTMLElement>("[data-show]")) {
    const isShown = (part.dataset.show ?? "")
      .split(" ")
      .some((situation) => situations.has(situation));
    part.hidden = Boolean(pending) || !isShown;
  }
}

const isWithoutAMasterPassword = () =>
  lastReadVault !== undefined && !hasMasterPassword(lastReadVault);

function renderTheWordsOfTheRecovery() {
  const { heading, button: label } = isWithoutAMasterPassword()
    ? words.recoveryWithoutAMasterPassword
    : words.recoveryOfAForgottenPassword;
  $("#recover-title").textContent = heading;
  $("#btn-recover").textContent = label;
}

async function render() {
  let state: State;
  try {
    state = await currentState();
  } catch (err) {
    pageMessage(errorMessage(err), "error");
    return;
  }
  const status = $("#status");
  status.textContent = STATUS_LABEL[state];
  status.dataset.state = state;
  $("#btn-lock-now").hidden = state !== "unlocked" || Boolean(pending);

  $("#card-pending").hidden = !pending;
  renderTheParts(state);
  renderTheWordsOfTheRecovery();
  input("#rotate-pw").disabled = isWithoutAMasterPassword();
  $("#restore-overwrite-wrap").hidden = state === "none";
  $("#export-meta").textContent = lastReadVault
    ? `마지막 변경: ${formatTime(lastReadVault.updatedAt)}`
    : "";
  for (const card of [changedSettings, sitesLeft])
    if (state === "unlocked" && !pending) await card.draw();
    else card.takeAway();
  await renderPasskeys(state);
  showMessage($(state === "unlocked" ? "#unlock-msg" : "#passkeys-msg"), "");
  await renderLegacy(state);
  if (state === "unlocked") await renderDevices();
}

function pageMessage(text: string, kind: MessageKind = "ok") {
  showMessage($("#page-msg"), text, kind);
  if (text) window.scrollTo({ top: 0, behavior: "smooth" });
}

function passwordPairProblem(pw: string, pw2: string) {
  return (
    checkPasswordPolicy(pw) ??
    (pw !== pw2
      ? "두 번 입력한 비밀번호가 달라요. 같은 비밀번호를 입력해 주세요"
      : null)
  );
}

const twoDigits = (part: PartOfADate) => String(plain(part)).padStart(2, "0");

function stamp(d = new Date()) {
  const month = twoDigits(partOfADate.of(d.getMonth() + 1));
  const day = twoDigits(partOfADate.of(d.getDate()));
  const hours = twoDigits(partOfADate.of(d.getHours()));
  const minutes = twoDigits(partOfADate.of(d.getMinutes()));
  return `${d.getFullYear()}${month}${day}-${hours}${minutes}` as const;
}

const formatTime = (iso: string) => new Date(iso).toLocaleString("ko-KR");

async function commitSlots(
  next: Vault,
  slots: ("password" | "recovery")[],
  requireLeave: () => Promise<void> = async () => undefined,
) {
  await updateTheVaultOf(next.id, async (latest) => {
    await requireLeave();
    const merged = { ...latest, updatedAt: next.updatedAt } satisfies Vault;
    if (slots.includes("password")) merged.password = next.password;
    if (slots.includes("recovery")) merged.recovery = next.recovery;
    return merged;
  });
}

function beginPending({ title, intro, ...rest }: PendingCard) {
  pending = rest;
  $("#pending-title").textContent = title;
  $("#pending-intro").textContent = intro;
  $("#pending-key").textContent = rest.recoveryKey;
  input("#pending-ack").checked = false;
  button("#btn-pending-confirm").disabled = true;
  showMessage($("#pending-msg"), "");
  pageMessage("");
  void render();
  window.scrollTo({ top: 0 });
}

function endPending() {
  pending = undefined;
  void render();
}

input("#pending-ack").addEventListener("change", () => {
  button("#btn-pending-confirm").disabled = !input("#pending-ack").checked;
});

$("#btn-pending-copy").addEventListener("click", () => {
  if (pending) void copyText(pending.recoveryKey, "복구 키");
});

function recoveryKeyFileText(recoveryKey: string, vaultId: string) {
  return [
    "vault 복구 키",
    `발급: ${new Date().toLocaleString("ko-KR")}`,
    `금고 ID: ${vaultId.slice(0, 8)}`,
    "",
    recoveryKey,
    "",
    "이 키가 있으면 마스터 비밀번호 없이 금고를 열 수 있어요.",
    "비밀번호를 잊었을 때: vault master recover --key-file <이 파일>  (또는 확장 설정의 '복구 키로 재설정')",
    "복구 키를 새로 발급하거나 복구에 쓰면 이 파일의 키는 더 쓸 수 없어요.",
    "",
  ].join("\n");
}

async function writeTextFile(
  dir: FileSystemDirectoryHandle,
  name: string,
  text: string,
) {
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close();
}

async function exists(dir: FileSystemDirectoryHandle, name: string) {
  try {
    await dir.getFileHandle(name);
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === "NotFoundError")
      return false;
    throw err;
  }
}

async function saveRecoveryKeyToFolder(p: PendingSave) {
  const text = recoveryKeyFileText(p.recoveryKey, p.vaultId);
  const base = `vault-recovery-key-${stamp()}` as const;
  if (!window.showDirectoryPicker) {
    download(`${base}.txt`, text, "text/plain");
    return;
  }
  let dir: FileSystemDirectoryHandle;
  try {
    dir = await window.showDirectoryPicker({
      id: "vault-recovery",
      mode: "readwrite",
      startIn: "documents",
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return;
    throw err;
  }
  let name = `${base}.txt` satisfies string;
  for (let n = 2; await exists(dir, name); n++) name = `${base}-${n}.txt`;
  await writeTextFile(dir, name, text);

  let readmeNote =
    "같은 폴더에 AI 에이전트 접근 금지 안내문(README.md)을 두었어요";
  if (!(await exists(dir, "README.md"))) {
    const readme = await (
      await fetch(chrome.runtime.getURL("src/recovery-readme.md"))
    ).text();
    await writeTextFile(dir, "README.md", readme);
  } else {
    const existing = await (
      await (await dir.getFileHandle("README.md")).getFile()
    ).text();
    if (!existing.startsWith("<!-- vault-recovery-folder -->")) {
      readmeNote =
        "이 폴더에 다른 README.md가 이미 있어서 AI 에이전트 접근 금지 안내문은 두지 않았어요";
    }
  }
  showMessage(
    $("#pending-msg"),
    `${dir.name}/${name}에 저장했어요. ${readmeNote}`,
    "ok",
  );
}

$("#btn-pending-download").addEventListener("click", async () => {
  const p = pending;
  if (!p) return;
  await busy(button("#btn-pending-download"), "저장 중…", async () => {
    try {
      await saveRecoveryKeyToFolder(p);
    } catch (err) {
      showMessage($("#pending-msg"), `저장하지 못했어요: ${errorMessage(err)}`);
    }
  });
});

$("#btn-pending-confirm").addEventListener("click", async () => {
  const p = pending;
  if (!p) return;
  await busy(button("#btn-pending-confirm"), "저장 중…", async () => {
    try {
      const { text, kind } = await p.commit();
      endPending();
      pageMessage(text, kind);
      void render();
    } catch (err) {
      showMessage($("#pending-msg"), errorMessage(err));
    }
  });
});

$("#btn-pending-cancel").addEventListener("click", () => {
  const left = pending?.leftByACancel ?? "";
  endPending();
  pageMessage(`취소했어요. 바뀐 것은 없어요\n${left}`.trim(), "warn");
});

window.addEventListener("beforeunload", (e) => {
  if (pending) e.preventDefault();
});

$("#form-setup").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#setup-msg");
  const pw = input("#setup-pw").value;
  const problem = passwordPairProblem(pw, input("#setup-pw2").value);
  if (problem) {
    showMessage(msg, problem);
    return;
  }
  showMessage(msg, "");

  await busy(button("#btn-setup"), "만드는 중…", async () => {
    const { vault, dek, recoveryKey } = await createVault(pw);
    form("#form-setup").reset();
    beginPending({
      title: "복구 키를 보관해 주세요",
      intro:
        "마스터 비밀번호를 잊었을 때 금고를 여는 유일한 방법이에요. 완료를 눌러야 금고가 만들어져요",
      recoveryKey,
      vaultId: vault.id,
      commit: async () => {
        try {
          await writeVaultFile(vault, null);
        } catch (err) {
          if (err instanceof ConflictError) {
            throw new Error(
              "그 사이 다른 곳에서 금고 파일을 만들었어요. 화면을 새로고침해 주세요",
              { cause: err },
            );
          }
          throw err;
        }
        await unlockSession(dek);
        return {
          text: words.theVaultIsMade,
          kind: "ok",
        };
      },
    });
  });
});

function notMade(cause: string) {
  return {
    text: [cause, words.thePasskeyMayBeDeleted].join("\n"),
    kind: "error",
  } satisfies PageMessage;
}

interface VaultOfAPasskey {
  vault: Vault;
  dek: Bytes;
}

async function keepTheVaultOfAPasskey(
  { vault, dek }: VaultOfAPasskey,
  server: SettingsOfTheServer,
) {
  try {
    await writeVaultFile(vault, null);
  } catch (err) {
    if (!(err instanceof ConflictError)) return notMade(errorMessage(err));
    await lock();
    return notMade(words.thereIsAVaultAlready);
  }
  await unlockSession(dek);
  showTheWayTo(pageOfTheAccountWith(server.address, location.href));
  return { text: words.theVaultIsMade, kind: "ok" } satisfies PageMessage;
}

drawTheSetupWithAPasskey(
  $("#setup-with-a-passkey"),
  wayToAServer,
  (server, { button: asker, say }) =>
    whileAsking(asker, async () => {
      say("");
      const drawn = await drawAVaultWithAPasskey({
        authenticator: authenticatorOfTheBrowser,
        rpId: server.passkeyDomain,
        nameOfTheDevice: nameOfThisDevice,
      });
      if (!drawn.isDrawn) {
        say(drawn.sentences.join("\n"));
        return;
      }
      beginPending({
        title: "복구 키를 보관해 주세요",
        intro: words.theRecoveryKeyOfAVaultWithAPasskey,
        recoveryKey: drawn.recoveryKey,
        vaultId: drawn.vault.id,
        commit: () => keepTheVaultOfAPasskey(drawn, server),
        leftByACancel: words.thePasskeyMayBeDeleted,
      });
    }),
);

$("#form-unlock").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#unlock-msg");
  showMessage(msg, "");
  await busy(button("#btn-unlock"), "확인 중…", async () => {
    try {
      const dek = await unlockWithPassword(
        await requireVault(),
        input("#unlock-pw").value,
      );
      await unlockSession(dek);
      form("#form-unlock").reset();
      pageMessage("잠금을 해제했어요");
    } catch (err) {
      showMessage(msg, errorMessage(err));
    }
  });
});

const account = new PasskeysOfTheAccount({
  way: wayToAServer,
  storage: storageOf(chrome.storage.local),
  keyOfTheFile: getSessionDek,
});

const passkeysOfTheFile = {
  authenticator: authenticatorOfTheBrowser,
  account,
  vault: requireVault,
};

let locksSeen = 0;

function openingOfTheVault() {
  const locksBefore = locksSeen;
  return async () =>
    locksSeen === locksBefore && (await getSessionDek()) !== null;
}

const pageOfAnOpenVault = () =>
  ({
    ...passkeysOfTheFile,
    isStillOpen: openingOfTheVault(),
    change: updateTheVaultOf,
  }) satisfies PageOfAnOpenVault;

const changedSettings = new CardOfTheChangedSettings({
  card: $("#card-key-settings"),
  authenticator: authenticatorOfTheBrowser,
  vault: requireVault,
  accounts: accountsWithSettings,
  openingOfTheVault,
  whileAsking,
  sayAboveTheCards: pageMessage,
  focusWhatIsLeft: () => focusUnlessHeld(button("#btn-lock-now")),
});

const sitesLeft = new CardOfTheSitesNotAsked({
  card: $("#card-sites-not-asked"),
  list: $("#sites-not-asked"),
  openingOfTheVault,
  whileAsking,
  buttonWithoutASite: button("#btn-lock-now"),
  readThePageAgain: render,
  focusUnlessHeld,
});

async function tellOnTheCardOfThePasskeys(step: Step<string>) {
  const sentence = step.isDone ? step.result : step.reason;
  if (sentence === null) return;
  await render();
  await sayAtThePasskeys(sentence, step.isDone ? "ok" : "error");
}

const buttonThatRemoves = (credential: string) =>
  [...$("#passkeys-list").querySelectorAll("button")].find(
    (each) => each.dataset.credential === credential,
  );

async function pressRemove(asker: HTMLButtonElement, credential: string) {
  await whileAsking(asker, async () => {
    showMessage($("#passkeys-msg"), "");
    await tellOnTheCardOfThePasskeys(
      await removeAPasskey(
        {
          ...pageOfAnOpenVault(),
          confirm: () =>
            question.ask({
              text: words.questionOfAPasskeyToRemove,
              confirm: words.remove,
            }),
        },
        credential,
      ),
    );
  });
  focusUnlessHeld(buttonThatRemoves(credential) ?? buttonThatIsLeft());
}

function buttonThatIsLeft() {
  const add = button("#btn-add-passkey");
  return add.checkVisibility() ? add : button("#btn-lock-now");
}

function passkeyRow({ credential, added, note }: RowOfAPasskey) {
  const remove = h(
    "button",
    {
      class: "btn btn-sm btn-danger",
      type: "button",
      dataset: { credential },
      onclick: () => void pressRemove(remove, credential),
    },
    words.remove,
  );
  return h(
    "li",
    { class: "device" },
    h(
      "div",
      { class: "device-main" },
      added,
      note && h("p", { class: "hint" }, note),
    ),
    remove,
  );
}

async function renderPasskeys(state: State) {
  const domain = await passkeyDomainOfThisDevice();
  const vault = lastReadVault;
  $("#btn-open-passkey").hidden =
    !vault || usablePasskeysOf(vault).length === 0;
  const card =
    vault && state === "unlocked"
      ? cardOfThePasskeysOf(vault, domain, new Date())
      : null;
  $("#card-passkeys").hidden = Boolean(pending) || !card;
  $("#btn-add-passkey").hidden = !card?.offersANewOne;
  $("#btn-remove-password").hidden = !card?.offersToRemoveTheMasterPassword;
  $("#passkeys-list").replaceChildren(...(card?.rows ?? []).map(passkeyRow));
  $("#passkeys-none").textContent = card?.sentenceWithoutARow ?? "";
}

function focusUnlessHeld(element: HTMLElement) {
  const holder = document.activeElement;
  if (holder === document.body || !holder?.checkVisibility()) element.focus();
}

async function whileAsking(asker: HTMLButtonElement, ask: () => Promise<void>) {
  await busy(asker, asker.textContent, ask);
  focusUnlessHeld(asker);
}

async function sayAtThePasskeys(text: string, kind: MessageKind) {
  const isTheCardShown = !$("#card-passkeys").hidden;
  if (isTheCardShown && (await getSessionDek()))
    showMessage($("#passkeys-msg"), text, kind);
  else pageMessage(text, kind);
}

function showTheWayTo(href: string) {
  const way = $("#way-to-the-account");
  way.replaceChildren(h("a", { href }, titleOfTheAccount));
  way.hidden = false;
}

button("#btn-add-passkey").addEventListener("click", () =>
  whileAsking(button("#btn-add-passkey"), async () => {
    showMessage($("#passkeys-msg"), "");
    const page = pageOfAnOpenVault();
    const rpId = await passkeyDomainOfThisDevice();
    const keyOfTheFile = await getSessionDek();
    if (rpId === null || keyOfTheFile === null) return;
    const { isAdded, sentences } = await addAPasskey({
      ...page,
      rpId,
      keyOfTheFile,
      nameOfTheDevice: nameOfThisDevice,
    });
    await render();
    await sayAtThePasskeys(sentences.join("\n"), isAdded ? "ok" : "error");
  }),
);

button("#btn-remove-password").addEventListener("click", async () => {
  await whileAsking(button("#btn-remove-password"), async () => {
    showMessage($("#passkeys-msg"), "");
    await tellOnTheCardOfThePasskeys(
      await removeTheMasterPassword({
        ...pageOfAnOpenVault(),
        confirm: () =>
          question.ask({
            text: words.questionOfTheMasterPassword,
            confirm: words.removeTheMasterPassword,
          }),
      }),
    );
  });
  focusUnlessHeld(buttonThatIsLeft());
});

const askForAPasskey = () =>
  whileAsking(button("#btn-open-passkey"), async () => {
    showMessage($("#unlock-msg"), "");
    const opening = await openWithAPasskey({
      ...passkeysOfTheFile,
      unlock: unlockSession,
    });
    if (opening.isOpen) pageMessage(words.theVaultIsOpen);
    else if ((await getSessionDek()) === null)
      showMessage($("#unlock-msg"), opening.reason);
  });

button("#btn-open-passkey").addEventListener("click", askForAPasskey);

$("#btn-lock-now").addEventListener("click", async () => {
  await lock();
  pageMessage("금고를 잠갔어요");
});

$("#form-recover").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#recover-msg");
  const pw = input("#recover-pw").value;
  const problem = passwordPairProblem(pw, input("#recover-pw2").value);
  if (problem) {
    showMessage(msg, problem);
    return;
  }
  showMessage(msg, "");

  await busy(button("#btn-recover"), "확인 중…", async () => {
    try {
      const { vault, dek, recoveryKey } = await recoverWithRecoveryKey(
        await requireVault(),
        input("#recover-key").value,
        pw,
      );
      form("#form-recover").reset();
      beginPending({
        title: "새 복구 키를 보관해 주세요",
        intro:
          "입력한 복구 키는 더 쓸 수 없고, 아래 새 키로 바뀌어요. 완료를 눌러야 새 비밀번호와 새 복구 키를 쓸 수 있어요",
        recoveryKey,
        vaultId: vault.id,
        commit: async () => {
          await commitSlots(vault, ["password", "recovery"]);
          await unlockSession(dek);
          return {
            text: "마스터 비밀번호를 새로 만들었어요. 이전 백업 파일은 이전 비밀번호나 복구 키로 열리니, 새 백업을 받아 주세요",
            kind: "ok",
          };
        },
      });
    } catch (err) {
      showMessage(msg, errorMessage(err));
    }
  });
});

$("#form-change-pw").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#change-msg");
  const pw = input("#change-pw").value;
  const problem = passwordPairProblem(pw, input("#change-pw2").value);
  if (problem) {
    showMessage(msg, problem);
    return;
  }
  showMessage(msg, "");

  await busy(button("#btn-change"), "변경 중…", async () => {
    try {
      const vault = await requireVault();
      const dek = await unlockWithPassword(
        vault,
        input("#change-current").value,
      );
      await commitSlots(await changePassword(vault, dek, pw), ["password"]);
      form("#form-change-pw").reset();
      showMessage(msg, "비밀번호를 변경했어요. 새 백업을 받아 주세요", "ok");
      void render();
    } catch (err) {
      showMessage(
        msg,
        err instanceof WrongSecretError
          ? "현재 비밀번호가 맞지 않아요. 다시 입력해 주세요"
          : errorMessage(err),
      );
    }
  });
});

function showANewRecoveryKey(
  { vault, recoveryKey }: Awaited<ReturnType<typeof rotateRecoveryKey>>,
  requireLeave?: () => Promise<void>,
) {
  beginPending({
    title: "새 복구 키를 보관해 주세요",
    intro: "완료를 누르면 이전 복구 키는 더 쓸 수 없어요",
    recoveryKey,
    vaultId: vault.id,
    commit: async () => {
      await commitSlots(vault, ["recovery"], requireLeave);
      return {
        text: "복구 키를 새로 발급했어요. 새 백업을 받아 주세요",
        kind: "ok",
      };
    },
  });
}

async function requireAnOpenVaultForTheRecoveryKey() {
  if ((await getSessionDek()) === null)
    throw new Error(words.theRecoveryKeyStaysOnALockedVault);
}

async function rotateByAPasskey() {
  const step = await drawANewRecoveryKey(pageOfAnOpenVault());
  if (step.isDone)
    showANewRecoveryKey(step.result, requireAnOpenVaultForTheRecoveryKey);
  else if (step.reason !== null)
    showMessage($("#rotate-msg"), step.reason, "error");
}

$("#form-rotate").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#rotate-msg");
  showMessage(msg, "");
  if (isWithoutAMasterPassword()) {
    await whileAsking(button("#btn-rotate"), rotateByAPasskey);
    return;
  }
  await busy(button("#btn-rotate"), "확인 중…", async () => {
    try {
      const vault = await requireVault();
      const dek = await unlockWithPassword(vault, input("#rotate-pw").value);
      const rotated = await rotateRecoveryKey(vault, dek);
      form("#form-rotate").reset();
      showANewRecoveryKey(rotated);
    } catch (err) {
      showMessage(msg, errorMessage(err));
    }
  });
});

$("#btn-export").addEventListener("click", async () => {
  const vault = await loadVault();
  if (!vault) return;
  download(
    `chrome-vault-backup-${stamp()}.json`,
    JSON.stringify(vault, null, 2),
    "application/json",
  );
  toast("백업 파일을 내려받았어요");
});

let restoreCandidate: Vault | undefined;

function chooseTheBackup(backup: Vault | undefined) {
  restoreCandidate = backup;
  const needsTheRecoveryKey =
    backup !== undefined && !hasMasterPassword(backup);
  $("#restore-secret-of-either").hidden = needsTheRecoveryKey;
  $("#restore-secret-of-recovery").hidden = !needsTheRecoveryKey;
}

input("#restore-file").addEventListener("change", async () => {
  const msg = $("#restore-msg");
  const meta = $("#restore-meta");
  chooseTheBackup(undefined);
  meta.textContent = "";
  showMessage(msg, "");
  const file = input("#restore-file").files?.[0];
  if (!file) return;
  try {
    if (file.size > 20 * 1024 * 1024)
      throw new Error("파일이 너무 커요. 20MB보다 작은 파일을 골라 주세요");
    const backup = validateVault(JSON.parse(await file.text()));
    chooseTheBackup(backup);
    meta.textContent = `백업 시점: ${formatTime(backup.updatedAt)} · 금고 ID ${backup.id.slice(0, 8)}`;
  } catch (err) {
    showMessage(
      msg,
      err instanceof SyntaxError
        ? "Chrome Vault 백업 파일이 아니에요"
        : errorMessage(err),
    );
  }
});

const sentenceOfTheRestoreOf = (backup: Vault) =>
  hasMasterPassword(backup)
    ? '백업을 복원했어요. 백업할 때의 마스터 비밀번호로 잠금을 해제해 주세요. 기억나지 않으면 "복구 키로 재설정"을 써 주세요'
    : words.theBackupIsRestored;

function restoreErrorMessage(err: unknown, backup: Vault) {
  if (err instanceof WrongSecretError)
    return hasMasterPassword(backup)
      ? "이 백업의 마스터 비밀번호나 복구 키가 아니에요"
      : words.notTheRecoveryKeyOfTheBackup;
  if (err instanceof ConflictError)
    return "그 사이 금고 파일이 바뀌었어요. 다시 시도해 주세요";
  return errorMessage(err);
}

$("#form-restore").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#restore-msg");
  const candidate = restoreCandidate;
  if (!candidate) {
    showMessage(msg, "백업 파일을 먼저 골라 주세요");
    return;
  }
  const { vault: existing, revision } = await readVaultFile();
  if (existing && !input("#restore-overwrite").checked) {
    showMessage(msg, "지금 금고를 덮어쓰려면 위의 확인란을 선택해 주세요");
    return;
  }
  showMessage(msg, "");

  await busy(button("#btn-restore"), "확인 중…", async () => {
    try {
      await unlockWithEither(candidate, input("#restore-secret").value);
      await lock();
      await forgetTheAgreementsOf(candidate.id);
      await writeVaultFile(candidate, revision);
      chooseTheBackup(undefined);
      form("#form-restore").reset();
      $("#restore-meta").textContent = "";
      void render();
      pageMessage(sentenceOfTheRestoreOf(candidate));
    } catch (err) {
      showMessage(msg, restoreErrorMessage(err, candidate));
    }
  });
});

async function renderLegacy(state: State) {
  const legacy = state === "disconnected" ? null : await loadLegacyVault();
  $("#card-legacy").hidden = Boolean(pending) || !legacy;
  if (!legacy) return;
  $("#btn-legacy-move").hidden = state !== "none";
  $("#legacy-intro").textContent =
    state === "none"
      ? "이전 버전은 금고를 브라우저 안에 저장했어요. 이제는 vault 앱의 금고 파일을 써요. 옮기면 터미널과 확장이 같은 금고를 써요"
      : "금고 파일이 이미 있어서 자동으로 합치지 않아요. 필요하면 백업 파일로 내려받은 뒤에 브라우저 사본을 지워 주세요";
}

$("#btn-legacy-move").addEventListener("click", async () => {
  await busy(button("#btn-legacy-move"), "옮기는 중…", async () => {
    try {
      const legacy = validateVault(await loadLegacyVault());
      await writeVaultFile(legacy, null);
      await removeLegacyVault();
      pageMessage(
        "브라우저 안의 금고를 금고 파일로 옮겼어요. 같은 마스터 비밀번호로 열 수 있어요",
      );
    } catch (err) {
      showMessage(
        $("#legacy-msg"),
        err instanceof ConflictError
          ? "그 사이 금고 파일이 생겼어요. 화면을 새로고침해 주세요"
          : errorMessage(err),
      );
    }
  });
  void render();
});

$("#btn-legacy-export").addEventListener("click", async () => {
  const legacy = await loadLegacyVault();
  if (!legacy) return;
  download(
    `chrome-vault-browser-copy-${stamp()}.json`,
    JSON.stringify(legacy, null, 2),
    "application/json",
  );
  toast("브라우저 사본을 내려받았어요");
});

armedClick(
  button("#btn-legacy-remove"),
  "정말 지우기 (다시 누르기)",
  async () => {
    await removeLegacyVault();
    pageMessage("브라우저 안의 예전 금고를 지웠어요", "warn");
    void render();
  },
);

select("#autolock").addEventListener("change", async () => {
  await saveSettings({
    ...(await loadSettings()),
    autoLockMinutes: minutesUntilTheLock.of(Number(select("#autolock").value)),
  });
  toast("저장했어요");
});

const devicesMsg = (text: string, kind: MessageKind = "error") =>
  showMessage($("#devices-msg"), text, kind);

$("#form-device-name").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = input("#device-name").value.trim();
  await saveSettings({ ...(await loadSettings()), deviceName: name });
  try {
    await shareCall({ type: "share-restart" });
    toast("저장했어요");
  } catch (err) {
    devicesMsg(errorMessage(err));
  }
});

async function renderDevices() {
  const list = $("#devices-list");
  let devices;
  try {
    devices = await shareDevices();
  } catch (err) {
    list.replaceChildren(h("p", { class: "hint" }, errorMessage(err)));
    return;
  }
  if (!devices.length) {
    list.replaceChildren(
      h(
        "p",
        { class: "hint" },
        "아직 연결된 기기가 없어요. 아래에서 연결해 주세요",
      ),
    );
    return;
  }
  list.replaceChildren(
    ...devices.map((d) => {
      const forget = h(
        "button",
        { class: "btn btn-sm btn-danger", type: "button" },
        "지우기",
      );
      armedClick(forget, "정말 지우기", async () => {
        try {
          await shareCall({ type: "share-forget", id: d.id });
          await renderDevices();
        } catch (err) {
          devicesMsg(errorMessage(err));
        }
      });
      return h(
        "div",
        { class: "device", dataset: { device: d.id } },
        h(
          "div",
          { class: "device-main" },
          h("strong", {}, d.name),
          h(
            "div",
            { class: "hint" },
            `연결 ${formatTime(d.pairedAt)}${d.lastSeenAt ? ` · 마지막 전송 ${formatTime(d.lastSeenAt)}` : ""}`,
          ),
        ),
        forget,
      );
    }),
  );
}

function renderListening(s: ShareState) {
  const status = $("#devices-status");
  if (s.listening) {
    status.textContent = `다른 기기에는 "${s.name}" 이름으로 보여요 · 연결된 기기가 보내는 항목을 받는 중`;
  } else if (s.error) {
    status.textContent = `받기를 시작하지 못했어요: ${s.error}`;
  } else {
    status.textContent = "항목을 받을 준비를 하고 있어요";
  }
}

function incomingPairingStatusText(
  s: ShareState,
  pairing: NonNullable<ShareState["pairing"]>,
) {
  if (pairing.stage === "waiting") {
    const manual = s.addrs.map((a) => a).join(", ");
    return `연결 요청을 기다리는 중 (약 2분). 상대 PC의 "연결 요청 보내기"에서 주변 기기를 찾아 "${s.name}" 기기를 고르면 돼요.${manual ? ` 목록에 보이지 않으면 상대가 주소를 직접 입력해요: ${manual} (포트는 상대 화면의 안내대로)` : ""}` as const;
  }
  if (pairing.stage === "code") {
    return `"${pairing.peerName || "이름 없는 기기"}" 쪽에서 연결했어요. 아래 코드를 그 사람에게 알려 주세요. 상대가 코드를 입력하면 허용할지 물어요` as const;
  }
  return "";
}

function renderIncomingPairing(s: ShareState) {
  const p = s.pairing;
  $("#pairing").hidden = !p;
  $("#btn-pairing-start").hidden = Boolean(p);
  if (!p) return;
  const ps = $("#pairing-status");
  const code = $("#pairing-code");
  code.hidden = !p.sas;
  if (p.sas) code.textContent = formatSas(p.sas);
  $("#pairing-request").hidden = p.stage !== "request";
  $("#pairing-peer").textContent = p.peerName || "이름 없는 기기";
  ps.textContent = incomingPairingStatusText(s, p);
}

function renderOutgoingPairing(o: ShareState["outbound"]) {
  const codeForm = $("#form-pair-code");
  const st = $("#pair-status");
  codeForm.hidden = o?.stage !== "code";
  $("#pair-discover-row").hidden = Boolean(
    o &&
    (o.stage === "code" || o.stage === "waiting" || o.stage === "connecting"),
  );
  $("#form-pair-manual").hidden = Boolean(
    o &&
    (o.stage === "code" || o.stage === "waiting" || o.stage === "connecting"),
  );
  if (o) {
    $("#pair").hidden = false;
    $("#pair-peer-name").textContent = o.peerName || "상대";
    if (o.stage === "connecting") showMessage(st, "연결 중…", "ok");
    else if (o.stage === "code") {
      showMessage(
        st,
        `"${o.peerName || "상대"}" 기기에 연결했어요. 그 화면에 보이는 코드를 입력해 주세요`,
        "ok",
      );
      input("#pair-code").focus();
    } else if (o.stage === "waiting")
      showMessage(
        st,
        `코드가 맞아요. "${o.peerName || "상대"}" 쪽에서 허용하기를 기다리는 중…`,
        "ok",
      );
    else if (o.stage === "done")
      showMessage(
        st,
        `"${o.peerName || "상대"}" 기기와 연결했어요. 이제 팝업에서 항목을 골라 바로 보낼 수 있어요`,
        "ok",
      );
    else if (o.stage === "failed")
      showMessage(
        st,
        o.message ?? "연결하지 못했어요. 다시 시도해 주세요",
        "warn",
      );
  } else {
    showMessage(st, "");
  }
}

let lastSettledPairings = -1;

function rereadDevicesWhenPairingSettles(s: ShareState) {
  const settled = (s.outbound?.stage === "done" ? 1 : 0) + (s.pairing ? 0 : 1);
  if (settled !== lastSettledPairings) {
    lastSettledPairings = settled;
    void renderDevices();
  }
}

function renderShareState(s: ShareState) {
  renderListening(s);
  renderIncomingPairing(s);
  renderOutgoingPairing(s.outbound);
  rereadDevicesWhenPairingSettles(s);
}

onShareState(renderShareState);

$("#btn-pairing-start").addEventListener("click", async () => {
  devicesMsg("");
  try {
    const state = await shareCallForState({ type: "share-pairing-start" });
    if (!state.listening)
      devicesMsg(
        state.error
          ? `받기를 시작하지 못했어요: ${state.error}`
          : "먼저 잠금을 해제해 주세요",
      );
  } catch (err) {
    devicesMsg(errorMessage(err));
  }
});
$("#btn-pairing-stop").addEventListener("click", () =>
  shareCall({ type: "share-pairing-stop" }).catch(() => undefined),
);
$("#btn-pairing-allow").addEventListener("click", () =>
  shareCall({ type: "share-pairing-decide", allow: true }).catch(
    () => undefined,
  ),
);
$("#btn-pairing-deny").addEventListener("click", () =>
  shareCall({ type: "share-pairing-decide", allow: false }).catch(
    () => undefined,
  ),
);

$("#btn-pair-open").addEventListener("click", () => {
  $("#pair").hidden = false;
  $("#pair-peers").replaceChildren();
  devicesMsg("");
});
$("#btn-pair-close").addEventListener("click", async () => {
  await shareCall({ type: "share-pair-cancel" }).catch(() => undefined);
  await shareCall({ type: "share-pair-clear" }).catch(() => undefined);
  $("#pair").hidden = true;
  $("#pair-peers").replaceChildren();
});

async function beginPair(addr: string, port: Port) {
  devicesMsg("");
  try {
    await shareCall({ type: "share-pair-begin", addr, port });
  } catch (err) {
    devicesMsg(errorMessage(err), "warn");
  }
}

$("#btn-pair-discover").addEventListener("click", async () => {
  await busy(button("#btn-pair-discover"), "찾는 중…", async () => {
    const list = $("#pair-peers");
    list.replaceChildren();
    devicesMsg("");
    try {
      const peers = await shareDiscover();
      if (!peers.length) {
        devicesMsg(
          '받는 기기가 보이지 않아요. 상대 PC에서 금고를 열고 "연결 요청 받기"를 눌렀는지, 같은 네트워크인지 확인해 주세요. 주소를 직접 입력해도 돼요',
          "warn",
        );
        return;
      }
      for (const p of peers) {
        list.append(
          h(
            "button",
            {
              class: "btn",
              type: "button",
              dataset: { peer: `${p.addr}:${plain(p.port)}` as const },
              onclick: () => beginPair(p.addr, p.port),
            },
            `${p.name} (${p.addr})${p.paired ? " · 이미 연결됨" : ""}`,
          ),
        );
      }
    } catch (err) {
      devicesMsg(errorMessage(err));
    }
  });
});

$("#form-pair-manual").addEventListener("submit", async (e) => {
  e.preventDefault();
  const [, addr, port] =
    /^\s*(\d{1,3}(?:\.\d{1,3}){3}):(\d{1,5})\s*$/.exec(
      input("#pair-manual").value,
    ) ?? [];
  if (addr === undefined || port === undefined) {
    devicesMsg(
      "주소는 10.0.0.7:51234처럼 입력해 주세요. 포트는 상대 화면의 안내에 있어요",
    );
    return;
  }
  await beginPair(addr, portKind.of(Number(port)));
});

$("#form-pair-code").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = input("#pair-code").value;
  input("#pair-code").value = "";
  await busy(button("#btn-pair-code"), "확인 중…", async () => {
    try {
      await shareCall({ type: "share-pair-code", code });
    } catch (err) {
      devicesMsg(errorMessage(err));
    }
  });
});

function renderAppUpdate(s: AppUpdateStatus) {
  $("#app-update-summary").textContent = summary(s);
  const meta = [
    s.source && `출처 ${s.source}`,
    s.checkedAt && `마지막 확인 ${formatTime(s.checkedAt)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  $("#app-update-meta").textContent = meta;
  $("#app-update-token").hidden = !needsToken(s);
  $("#btn-app-update-apply").hidden = !s.available;
}

async function loadAppUpdate(refresh: boolean) {
  try {
    renderAppUpdate(await requestStatus(refresh));
  } catch (err) {
    showMessage($("#app-update-msg"), errorMessage(err));
  }
}

$("#btn-app-update-check").addEventListener("click", async () => {
  showMessage($("#app-update-msg"), "");
  await busy(button("#btn-app-update-check"), "확인 중…", () =>
    loadAppUpdate(true),
  );
});

$("#btn-app-update-apply").addEventListener("click", async () => {
  const msg = $("#app-update-msg");
  showMessage(
    msg,
    "새 버전을 받아 서명을 확인하고 있어요. 관리자 확인 창이 열리면 허용해 주세요",
    "ok",
  );
  await busy(button("#btn-app-update-apply"), "받는 중…", async () => {
    try {
      const r = await requestApply();
      showMessage(msg, r.message, r.ok ? "ok" : "error");
    } catch (err) {
      showMessage(msg, errorMessage(err));
    }
  });
});

$("#btn-reconnect").addEventListener("click", () => render());

onLockStateChange((isUnlocked) => {
  if (!isUnlocked) {
    locksSeen += 1;
    question.close();
  }
  void render();
});
window.addEventListener("focus", () => {
  if (!pending) void render();
});

const HASH_TARGETS = new Map([
  ["#key-settings", "#card-key-settings"],
  ["#setup", "#card-setup"],
  ["#recover", "#card-recover"],
  ["#restore", "#card-restore"],
  ["#devices", "#card-devices"],
]);

const hashThatAsksForAPasskey = "#passkey";

function tookTheAskOutOfTheAddress() {
  if (location.hash !== hashThatAsksForAPasskey) return false;
  history.replaceState(null, "", location.pathname);
  return true;
}

void (async () => {
  const isToAsk = tookTheAskOutOfTheAddress();
  const { autoLockMinutes, deviceName } = await loadSettings();
  select("#autolock").value = String(plain(autoLockMinutes));
  input("#device-name").value = deviceName;
  await render();
  showTheWayTo(pageOfTheAccount);
  if (isToAsk && button("#btn-open-passkey").checkVisibility())
    void askForAPasskey();
  void loadAppUpdate(false);
  void lastApply().then((r) => {
    if (r && Date.now() - plain(r.at) < 10 * 60_000)
      showMessage($("#app-update-msg"), r.message, r.ok ? "ok" : "error");
  });
  const selector = HASH_TARGETS.get(location.hash);
  const target = selector ? $(selector) : null;
  if (target && !target.hidden) {
    target.scrollIntoView({ block: "start" });
    target.classList.add("flash");
    target.querySelector("input")?.focus();
  }
})();

import { CardsOfTheApprovals } from "chrome-vault/popup/approvals";
import type { AccountWithApprovals } from "chrome-vault/popup/cards-of-an-account";
import { drawTheChangedSettings } from "chrome-vault/popup/changed-settings";
import { filesOfThePopup } from "chrome-vault/popup/files-in-the-popup";
import type {
  EntryInAFile,
  FileInThePopup,
} from "chrome-vault/popup/files-in-the-popup";
import {
  concealTheShownPassword,
  rowOfAPassword,
  showAtAPress,
} from "chrome-vault/popup/password-rows";
import { PlacesOnTheEditScreen } from "chrome-vault/popup/places-on-the-edit-screen";
import { TypeOnTheEditScreen } from "chrome-vault/popup/type-of-a-key";
import { TypedPassword } from "chrome-vault/popup/typed-password";
import {
  anAccountDoesNotOpen,
  theMovedEntryIsLeft,
} from "chrome-vault/src/account-words";
import {
  bannerText,
  lastApply,
  requestApply,
  requestStatus,
} from "chrome-vault/src/app-update";
import { fillCredentials } from "chrome-vault/src/autofill";
import type { FillReason } from "chrome-vault/src/autofill";
import type { ChangeOfEntries } from "chrome-vault/src/changed-entries";
import { periodOfTheKeyChange } from "chrome-vault/src/choice-of-a-key-change";
import { nameOfTheConnectionOf } from "chrome-vault/src/connection";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  addressOfTheForm,
  editControls,
  entryAddress,
  entryForAnotherAccount,
  entrySubtitle,
  forTheEntryInUse,
  inTheOrderOfTheList,
  listControls,
  nameInTheList,
  periodOfTheChange,
  saveEntry,
  withTheUnsurePasswordSettled,
} from "chrome-vault/src/entry-screens";
import type {
  AnswerOfAPerson,
  ChosenPeriod,
  FormWithAPlace,
} from "chrome-vault/src/entry-screens";
import {
  passwordBeingSetIn,
  passwordsStillKeptIn,
  standOfThePassword,
} from "chrome-vault/src/fields-of-a-change";
import { HostUnavailableError } from "chrome-vault/src/host";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import { kindsOfTheLogins } from "chrome-vault/src/made-logins";
import { messageThatTheMarksWereSeen } from "chrome-vault/src/marks-seen";
import { approvalsReachedBy } from "chrome-vault/src/messages-of-the-approvals";
import { withoutTheEntry } from "chrome-vault/src/moves";
import { passkeyIn } from "chrome-vault/src/passkey-of-a-service";
import {
  linkToAForgottenPassword,
  makeAMasterPassword,
  sentenceOfTheAddition,
} from "chrome-vault/src/passkey-words";
import { marksOfTheRow } from "chrome-vault/src/places-of-an-entry";
import {
  howThePageGoesOnIn,
  takeTheTabOfThePress,
} from "chrome-vault/src/press-that-opened-the-popup";
import { questionOfThePage } from "chrome-vault/src/question";
import type { DeviceSummary } from "chrome-vault/src/share-agent";
import {
  shareCall,
  shareDevices,
  shareSend,
} from "chrome-vault/src/share-client";
import {
  entryFillability,
  isALoginOfTheHost,
  pageSupport,
  siteLabel,
} from "chrome-vault/src/site";
import type { Fillability } from "chrome-vault/src/site";
import {
  getSessionDek,
  loadVault,
  lock,
  nameOfTheSettingsOfTheKeysOf,
  onLockStateChange,
  touch,
  unlockSession,
} from "chrome-vault/src/store";
import { storageOf } from "chrome-vault/src/this-device";
import {
  $,
  h,
  armedClick,
  busy,
  copyText,
  errorMessage,
  requiredElement,
  showMessage,
  toast,
} from "chrome-vault/src/ui";
import {
  hasMasterPassword,
  isKey,
  isValue,
  isMaker,
  readEntries,
  unlockWithPassword,
  usablePasskeysOf,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import { isAtASiteLeft } from "chrome-vault/src/what-is-not-asked";
import {
  askWhichPasswordIsTaken,
  descriptionOfThePasswordChange,
  howTheChangeStands,
  keptPassword,
  keptUntil,
  labelOfThePasswordChange,
  newPassword,
  savedPassword,
  theNewPasswordIsUsed,
  theSavedPasswordIsUsed,
  useTheNewPassword,
  useTheSavedPassword,
  whenNeitherIsTaken,
} from "chrome-vault/src/words-of-a-change";
import {
  descriptionOfTheKeyChange,
  howTheChangeOfAKeyStands,
  labelOfTheKeyChange,
  whatIsLeftOfAKey,
} from "chrome-vault/src/words-of-a-key-change";
import {
  deleteTheEntry,
  labelOfThePasskey,
  thePasskeyGoesWithTheEntry,
} from "chrome-vault/src/words-of-a-passkey";
import {
  backFromTheRecord,
  theRecordOfUses,
} from "chrome-vault/src/words-of-uses";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

class PopupState {
  dek: Bytes | null = null;
  files: FileInThePopup[] = [];
  activeTabAtOpening: chrome.tabs.Tab | undefined;
  isAtASiteLeft = false;
  isAnAccountMissing = false;
  tabOfThePress: Tab | null = null;
  edited: EntryInAFile | null = null;
  shownInTheRecord: EntryInAFile | null = null;
  connectedDevices: DeviceSummary[] = [];
  idsPickedToSend: Set<string> | null = null;
  hasAPeriod = false;
  periodAtOpening = "off";
}

type OutcomeOfASave = "saved" | "changed-meanwhile" | "left-where-it-was";

const theVaultChangedBeforeTheSave =
  "그 사이 금고가 바뀌어서 저장하지 못했어요. 목록에서 다시 확인해 주세요";
const theVaultChangedBeforeTheDeletion =
  "그 사이 금고가 바뀌어서 삭제하지 못했어요. 목록에서 다시 확인해 주세요";

const state = new PopupState();
const question = questionOfThePage();
drawTheChangedSettings($("#changed-settings"), () =>
  openOptions("#key-settings"),
);
const approvals = new CardsOfTheApprovals({
  place: $("#approvals"),
  placeOfTheChangedSettings: $("#changed-settings"),
  accounts: () => state.files.map(accountWithApprovals),
  question,
  use: () => void touch(),
});

function accountWithApprovals({ account, isTheFirst, vault }: FileInThePopup) {
  return {
    background: approvalsReachedBy(
      (message) => chrome.runtime.sendMessage(message),
      isTheFirst ? null : vault,
    ),
    further: isTheFirst ? null : { vault, name: account },
  } satisfies AccountWithApprovals;
}

const places = new PlacesOnTheEditScreen(showTheFieldOfTheChange);

const typeOfTheKey = new TypeOnTheEditScreen(() => {
  const { file, company } = places.chosen();
  return { company, settings: file.settings };
});

const typedPassword = new TypedPassword(() => void touch());

function usesOfEveryFile() {
  const [first, ...further] = state.files.map(({ uses }) => uses);
  return first?.with(further) ?? null;
}

const SCREENS = [
  "connect",
  "empty",
  "locked",
  "list",
  "edit",
  "record",
] as const;
type Screen = (typeof SCREENS)[number];

const input = (selector: string) => requiredElement(HTMLInputElement, selector);
const button = (selector: string) =>
  requiredElement(HTMLButtonElement, selector);
const choice = (selector: string) =>
  requiredElement(HTMLSelectElement, selector);
const textArea = (selector: string) =>
  requiredElement(HTMLTextAreaElement, selector);

function show(name: Screen) {
  for (const s of SCREENS) $(`#screen-${s}`).hidden = s !== name;
  $("#btn-lock").hidden =
    name !== "list" && name !== "edit" && name !== "record";
  $("#btn-record").hidden =
    name !== "list" || usesOfEveryFile()?.holdsAKey() !== true;
  $("#edit-unsure").replaceChildren();
  $("#edit-kept").replaceChildren();
  concealTheShownPassword();
  typedPassword.empty();
  if (name === "list") approvals.takeNoPressForAMoment();
}

function openOptions(hash = "") {
  void chrome.tabs.create({
    url: chrome.runtime.getURL(`options/options.html${hash}`),
  });
  window.close();
}

const pageUrl = () => state.activeTabAtOpening?.url ?? "";

function renderTheWaysToOpen(vault: Vault) {
  const hasAPassword = hasMasterPassword(vault);
  $("#unlock-field").hidden = !hasAPassword;
  $("#btn-unlock").hidden = !hasAPassword;
  $("#btn-passkey").hidden = usablePasskeysOf(vault).length === 0;
  $("#btn-recover").textContent = hasAPassword
    ? linkToAForgottenPassword
    : makeAMasterPassword;
}

async function vaultOfTheFile() {
  const vault = await loadVault();
  if (vault) renderTheWaysToOpen(vault);
  return vault;
}

function focusTheFirstWayToOpen() {
  const ways = ["#unlock-password", "#btn-passkey", "#btn-recover"].map((way) =>
    $(way),
  );
  ways.find((way) => way.checkVisibility())?.focus();
}

async function init() {
  chrome.runtime.sendMessage({ type: "update-check" }).catch(() => undefined);
  const tabOfAPress = await takeTheTabOfThePress();
  if (tabOfAPress !== null) state.tabOfThePress = tabOfAPress;
  [state.activeTabAtOpening] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });
  let vault: Vault | null;
  try {
    vault = await vaultOfTheFile();
  } catch (err) {
    if (!(err instanceof HostUnavailableError)) throw err;
    $("#connect-detail").textContent = err.detail ?? "";
    show("connect");
    return;
  }
  if (!vault) {
    show("empty");
    return;
  }
  const dek = await getSessionDek();
  if (!dek) {
    showLocked();
    return;
  }
  await enter(dek);
}

function showLocked(message = "") {
  state.dek = null;
  state.files = [];
  state.idsPickedToSend = null;
  tellOfTheMovedEntry(null);
  question.close();
  approvals.close();
  show("locked");
  showMessage($("#unlock-msg"), message, "warn");
  focusTheFirstWayToOpen();
}

const placesOfTheMessagesAboveTheList = [
  "#approvals",
  "#changed-settings",
  "#account-that-does-not-open",
] as const;

const showsAMessageAboveTheList = () =>
  placesOfTheMessagesAboveTheList
    .map((place) => $(place))
    .some((place) => !place.hidden && place.hasChildNodes());

async function howThePageGoesOn() {
  const { tabOfThePress, activeTabAtOpening } = state;
  state.tabOfThePress = null;
  return (
    tabOfThePress !== null &&
    plain(tabOfThePress) === activeTabAtOpening?.id &&
    howThePageGoesOnIn(tabOfThePress)
  );
}

async function enter(dek: Bytes) {
  if (await openTheFiles(dek)) await showTheList();
}

async function enterAfterTheMasterPassword(dek: Bytes) {
  if (!(await openTheFiles(dek))) return;
  const answer = await howThePageGoesOn();
  if (state.dek === null) return;
  if (answer === true && !showsAMessageAboveTheList()) {
    window.close();
    return;
  }
  await showTheList();
  if (answer === "takes-a-new-password")
    sayWhyNothingWasFilled("new-password-alone");
}

async function openTheFiles(dek: Bytes) {
  state.dek = dek;
  try {
    const vault = await vaultOfTheFile();
    if (!vault) throw new Error("금고 파일이 없어요");
    const { files, isOneMissing } = await filesOfThePopup(
      {
        kind: "open",
        keyOfTheFile: dek,
        vault: vault.id,
        storage: storageOf(chrome.storage.local),
      },
      await readEntries(vault, dek),
    );
    state.files = files;
    state.isAnAccountMissing = isOneMissing;
    showMessage(
      $("#account-that-does-not-open"),
      isOneMissing ? anAccountDoesNotOpen : null,
      "warn",
    );
  } catch {
    await lock();
    showLocked("금고가 바뀌었어요. 잠금을 다시 해제해 주세요");
    return false;
  }
  await touch();
  approvals.open();
  return true;
}

async function showTheList() {
  shareCall({ type: "share-seen" }).catch(() => undefined);
  chrome.runtime
    .sendMessage(messageThatTheMarksWereSeen)
    .catch(() => undefined);
  for (const file of state.files)
    file
      .readTheComputers()
      .then(showWhatTheComputersTold)
      .catch(() => undefined);
  [state.connectedDevices, state.isAtASiteLeft] = await Promise.all([
    shareDevices().catch(() => []),
    isAtASiteLeft(pageUrl()).catch(() => false),
  ]);
  renderList();
  show("list");
  input("#search").focus();
}

function tellOfTheMovedEntry(message: typeof theMovedEntryIsLeft | null) {
  showMessage($("#moved-entry-that-is-left"), message, "warn");
}

async function mutate(file: FileInThePopup, change: ChangeOfEntries) {
  if (!state.dek) {
    showLocked();
    return false;
  }
  const isChanged = await file.change(change);
  await touch();
  return isChanged;
}

$("#form-unlock").addEventListener("submit", async (event) => {
  event.preventDefault();
  const msg = $("#unlock-msg");
  const field = input("#unlock-password");
  showMessage(msg, "");
  await busy(button("#btn-unlock"), "확인 중…", async () => {
    try {
      const vault = await vaultOfTheFile();
      if (!vault) throw new Error("금고 파일이 없어요");
      const dek = await unlockWithPassword(vault, field.value);
      field.value = "";
      state.dek = dek;
      await unlockSession(dek);
      await enterAfterTheMasterPassword(dek);
    } catch (err) {
      showMessage(msg, errorMessage(err));
      field.select();
    }
  });
});

const FILL_ERRORS = {
  "no-password-field": "이 페이지에서 비밀번호 입력란을 찾지 못했어요",
  "no-fields": "이 페이지에서 아이디와 비밀번호 입력란을 찾지 못했어요",
  "origin-changed": "페이지 주소가 바뀌었어요. 팝업을 다시 열어 주세요",
  "new-password-alone":
    "새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요",
} satisfies Record<FillReason, string>;

const timeToReadWhatToDo = milliseconds.of(5000);

const sayWhyNothingWasFilled = (reason: FillReason) =>
  toast(
    FILL_ERRORS[reason],
    reason === "new-password-alone" ? timeToReadWhatToDo : undefined,
  );

function renderSiteBar() {
  const bar = $("#site-bar");
  const support = pageSupport(pageUrl());
  if (support === "unsupported") {
    bar.textContent = "이 페이지에서는 자동 채우기를 쓸 수 없어요";
    return;
  }
  const host = new URL(pageUrl()).host;
  bar.replaceChildren(
    "현재 사이트 ",
    h("strong", {}, host),
    support === "insecure" ? " · HTTP 페이지라 자동 채우기를 하지 않아요" : "",
  );
}

interface Row extends EntryInAFile {
  fit: Fillability;
}

const byTitle = (a: Row, b: Row) => inTheOrderOfTheList(a.entry, b.entry);

const entriesOfEveryFile = () =>
  state.files.flatMap((file) =>
    file.entries.map((entry) => ({ file, entry }) satisfies EntryInAFile),
  );

const canBeSent = ({ file, entry }: EntryInAFile) =>
  file.isTheFirst && !isMaker(entry);

const titleOfAGroup = (title: string) =>
  h("div", { class: "group-label" }, title);

const hasNoLoginOfTheSite = (held: EntryInAFile[]) =>
  !state.isAnAccountMissing &&
  pageSupport(pageUrl()) === "ok" &&
  !held.some(({ entry }) => isALoginOfTheHost(entry, pageUrl()));

function howALoginGetsIn() {
  if (state.activeTabAtOpening?.incognito)
    return "시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요";
  return state.isAtASiteLeft
    ? "이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요"
    : "다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요";
}

const groupOfASiteWithoutALogin = () => [
  titleOfAGroup("이 사이트"),
  h(
    "div",
    { class: "site-without-a-login" },
    h("p", {}, "이 사이트의 로그인이 아직 없어요"),
    h("p", { class: "hint" }, howALoginGetsIn()),
  ),
];

function renderList() {
  renderSiteBar();
  const list = $("#list");
  const query = input("#search").value.trim().toLowerCase();
  const matchesQuery = (e: Entry) =>
    !query ||
    [e.title, e.username, siteLabel(e.url), e.notes].some((v) =>
      v?.toLowerCase().includes(query),
    );

  const held = entriesOfEveryFile();
  const rows = held
    .filter(
      (each) =>
        (!state.idsPickedToSend || canBeSent(each)) && matchesQuery(each.entry),
    )
    .map(
      (each) =>
        ({
          ...each,
          fit: entryFillability(each.entry, pageUrl()),
        }) satisfies Row,
    );
  const here = rows.filter((r) => r.fit === "ok").toSorted(byTitle);
  const rest = rows.filter((r) => r.fit !== "ok").toSorted(byTitle);
  const isOfEveryEntry = !query && !state.idsPickedToSend;
  const saysThatTheSiteHasNone =
    (isOfEveryEntry || !held.length) && hasNoLoginOfTheSite(held);
  const isBesideTheSite = here.length > 0 || saysThatTheSiteHasNone;
  const titleOfTheRowsAlone = query ? "검색 결과" : "전체";

  $("#btn-select").hidden =
    !held.some(({ file }) => file.isTheFirst) || Boolean(state.idsPickedToSend);
  renderSendBar();
  list.replaceChildren(
    ...(saysThatTheSiteHasNone ? groupOfASiteWithoutALogin() : []),
  );
  if (!held.length) {
    if (saysThatTheSiteHasNone) return;
    list.append(
      h(
        "p",
        { class: "empty" },
        "저장된 항목이 없어요",
        h("br"),
        "+ 추가를 눌러 첫 계정을 저장해 주세요",
      ),
    );
    return;
  }
  if (!rows.length) {
    list.append(h("p", { class: "empty" }, "검색 결과가 없어요"));
    return;
  }
  if (here.length)
    list.append(titleOfAGroup("이 사이트"), ...here.map(entryRow));
  if (rest.length)
    list.append(
      titleOfAGroup(isBesideTheSite ? "다른 항목" : titleOfTheRowsAlone),
      ...rest.map(entryRow),
    );
}

function isCheckedBox(target: EventTarget | null) {
  return target instanceof HTMLInputElement && target.checked;
}

function entryRow({ file, entry: e, fit }: Row) {
  const sub = entrySubtitle(e);
  const controls = listControls(e, fit);
  const from =
    typeof e.receivedFrom === "string" && e.receivedFrom ? e.receivedFrom : "";
  const picked = state.idsPickedToSend;
  const marks = marksOfTheRow(e, file.companies, new Date());
  const place = marks.company ?? (file.isTheFirst ? null : file.account);
  const marksToChange = file.uses.marksToChangeOnTheRowOf(e, [
    marks.password,
    marks.keyToEnd,
    marks.passkeyToChange,
  ]);
  return h(
    "div",
    { class: fit === "ok" ? "entry match" : "entry", dataset: { id: e.id } },
    picked &&
      h("input", {
        type: "checkbox",
        class: "pick",
        "aria-label": `${nameInTheList(e)} 선택` as const,
        checked: picked.has(e.id),
        onchange: (ev: Event) => {
          if (isCheckedBox(ev.target)) picked.add(e.id);
          else picked.delete(e.id);
          renderSendBar();
        },
      }),
    h(
      "button",
      {
        class: "entry-main",
        type: "button",
        title: picked ? "선택" : "편집",
        onclick: () => {
          if (!picked) {
            openEdit({ file, entry: e });
            return;
          }
          if (picked.has(e.id)) picked.delete(e.id);
          else picked.add(e.id);
          renderList();
        },
      },
      h("div", { class: "entry-title" }, nameInTheList(e) || "(이름 없음)"),
      h(
        "div",
        { class: "entry-sub" },
        sub || "—",
        from &&
          h(
            "span",
            { class: "tag", title: `${from}에서 받은 항목` as const },
            `← ${from}`,
          ),
      ),
      (place !== null || marks.passkey !== null || marksToChange.length > 0) &&
        h(
          "div",
          { class: "entry-marks" },
          [place, marks.passkey].map(
            (mark) => mark !== null && h("span", {}, mark),
          ),
          marksToChange.map((mark) =>
            h("span", { class: "mark-to-change" }, mark),
          ),
        ),
    ),
    !picked &&
      h(
        "div",
        { class: "entry-actions" },
        controls.includes("fill") &&
          h(
            "button",
            {
              class: "btn btn-sm btn-primary",
              "data-action": "fill",
              onclick: () => fill({ file, entry: e }, e.password),
            },
            "채우기",
          ),
        controls.includes("copy-username") &&
          h(
            "button",
            {
              class: "btn btn-sm",
              onclick: () => copy(e.username ?? "", "아이디"),
            },
            "아이디 복사",
          ),
      ),
  );
}

async function copy(text: string, label: string) {
  try {
    await copyText(text, label);
    await touch();
  } catch {
    toast(`${label}를 복사하지 못했어요. 다시 시도해 주세요`);
  }
}

async function fill({ file, entry }: EntryInAFile, password: string) {
  const tab = state.activeTabAtOpening;
  if (!tab?.id || !tab.url || entryFillability(entry, tab.url) !== "ok") {
    toast("이 페이지에는 채울 수 없어요");
    return;
  }
  try {
    const kindOf = await kindsOfTheLogins();
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fillCredentials,
      args: [
        new URL(tab.url).origin,
        {
          username: entry.username ?? "",
          password,
          kind: kindOf({ vault: file.isTheFirst ? null : file.vault, entry }),
        },
        "popup",
      ],
    });
    const result = injection?.result;
    if (result?.ok) {
      await touch();
      window.close();
      return;
    }
    if (result) sayWhyNothingWasFilled(result.reason);
    else toast("채우지 못했어요");
  } catch {
    toast("이 페이지에는 채울 수 없어요");
  }
}

input("#search").addEventListener("input", renderList);

function deviceButtons(onPick: (d: DeviceSummary) => void) {
  if (!state.connectedDevices.length) {
    return [
      h(
        "p",
        { class: "hint" },
        "연결된 기기가 없어요. ",
        h(
          "button",
          {
            class: "btn-link",
            type: "button",
            onclick: () => openOptions("#devices"),
          },
          "설정에서 기기 연결…",
        ),
      ),
    ];
  }
  return [
    ...state.connectedDevices.map((d) =>
      h(
        "button",
        {
          class: "btn btn-sm",
          type: "button",
          dataset: { device: d.id },
          onclick: () => onPick(d),
        },
        d.name,
      ),
    ),
    h(
      "button",
      {
        class: "btn-link",
        type: "button",
        title: "다른 기기 연결",
        onclick: () => openOptions("#devices"),
      },
      "+ 기기",
    ),
  ];
}

async function sendEntries(
  ids: string[],
  device: DeviceSummary,
  trigger: HTMLElement,
) {
  if (!ids.length) {
    toast("보낼 항목을 골라 주세요");
    return false;
  }
  const label = trigger.textContent;
  trigger.setAttribute("disabled", "");
  trigger.textContent = "보내는 중…";
  try {
    const r = await shareSend(device.id, ids);
    const rejected = plain(r.rejected);
    toast(
      rejected
        ? `${r.name}에 ${plain(r.sent)}개를 보냈어요. ${rejected}개는 상대가 저장하지 않았어요`
        : `${r.name}에 ${plain(r.sent)}개를 보냈어요`,
    );
    await touch();
    return true;
  } catch (err) {
    toast(errorMessage(err));
    return false;
  } finally {
    trigger.removeAttribute("disabled");
    trigger.textContent = label;
  }
}

function renderSendBar() {
  const bar = $("#send-bar");
  const picked = state.idsPickedToSend;
  bar.hidden = !picked;
  if (!picked) return;
  $("#send-count").textContent = `${picked.size}개 선택 →`;
  $("#send-devices").replaceChildren(
    ...deviceButtons(async (d) => {
      const ids = [...picked];
      const btn = $("#send-devices").querySelector<HTMLElement>(
        `[data-device="${d.id}"]`,
      );
      if (!btn) return;
      if (await sendEntries(ids, d, btn)) {
        state.idsPickedToSend = null;
        renderList();
      }
    }),
  );
}

$("#btn-select").addEventListener("click", () => {
  state.idsPickedToSend = new Set();
  renderList();
});
$("#btn-select-cancel").addEventListener("click", () => {
  state.idsPickedToSend = null;
  renderList();
});

function nameForTheForm(entry: Entry | null, onSupportedPage: boolean) {
  if (entry) return entry.title ?? "";
  if (onSupportedPage) return new URL(pageUrl()).hostname;
  return "";
}

async function settle(answer: AnswerOfAPerson, pressed: HTMLButtonElement) {
  const { edited } = state;
  if (edited === null) return;
  const isSettled = await busy(pressed, "저장 중…", () =>
    mutate(edited.file, (entries) =>
      withTheUnsurePasswordSettled(entries, answer, new Date()),
    ),
  );
  if (state.dek === null) return;
  show("list");
  renderList();
  input("#search").focus();
  if (isSettled)
    toast(answer.isTaken ? theNewPasswordIsUsed : theSavedPasswordIsUsed);
}

function buttonToSettle(answer: AnswerOfAPerson) {
  const made = h(
    "button",
    { class: "btn", type: "button" },
    answer.isTaken ? useTheNewPassword : useTheSavedPassword,
  );
  made.addEventListener("click", () => settle(answer, made));
  return made;
}

function renderTheUnsurePassword(edited: EntryInAFile | null, now: Date) {
  const isUnsure =
    edited !== null && standOfThePassword(edited.entry, now) === "unsure";
  const unsure = isUnsure
    ? passwordBeingSetIn(edited.entry)?.password
    : undefined;
  $("#edit-unsure").hidden = unsure === undefined;
  if (edited === null || unsure === undefined) return;
  const { entry } = edited;
  const isAtItsSite = entryFillability(entry, pageUrl()) === "ok";
  const rowOf = (name: string, password: string) =>
    rowOfAPassword({
      name,
      until: null,
      password,
      fill: isAtItsSite ? () => void fill(edited, password) : null,
      whenShown: touch,
    });
  $("#edit-unsure").replaceChildren(
    h("p", {}, askWhichPasswordIsTaken),
    rowOf(savedPassword, entry.password),
    rowOf(newPassword, unsure),
    h(
      "div",
      { class: "unsure-choices" },
      buttonToSettle({ id: entry.id, unsure, isTaken: false }),
      buttonToSettle({ id: entry.id, unsure, isTaken: true }),
    ),
    h("p", {}, whenNeitherIsTaken),
  );
}

const renderTheKeptPasswords = (entry: Entry | null, now: Date) =>
  $("#edit-kept").replaceChildren(
    ...(entry === null ? [] : passwordsStillKeptIn(entry, now))
      .toReversed()
      .map(({ password, until }) =>
        rowOfAPassword({
          name: keptPassword,
          until: keptUntil(new Date(until), now),
          password,
          fill: null,
          whenShown: touch,
        }),
      ),
  );

const changeOfALogin = ({ file, entry }: EntryInAFile, now: Date) => ({
  period: periodOfTheChange(entry, file.recipes),
  label: labelOfThePasswordChange,
  description: descriptionOfThePasswordChange,
  stand: howTheChangeStands(entry, file, now),
  left: null,
});

const changeOfAKey = ({ file, entry }: EntryInAFile, now: Date) => ({
  period: periodOfTheKeyChange(entry, file),
  label: labelOfTheKeyChange,
  description: descriptionOfTheKeyChange,
  stand: howTheChangeOfAKeyStands(entry, file, now),
  left: whatIsLeftOfAKey(entry),
});

function changeOf(edited: EntryInAFile, now: Date) {
  return isKey(edited.entry)
    ? changeOfAKey(edited, now)
    : changeOfALogin(edited, now);
}

function showTheFieldOfTheChange() {
  $("#edit-change-field").hidden =
    !state.hasAPeriod || !places.chosen().file.isTheFirst;
}

function renderTheChange(edited: EntryInAFile | null, now: Date) {
  const change = edited && changeOf(edited, now);
  const period = change?.period ?? null;
  state.hasAPeriod = period !== null;
  showTheFieldOfTheChange();
  $("#edit-change-label").textContent = change?.label ?? "";
  $("#edit-change-hint").textContent = change?.description ?? "";
  state.periodAtOpening = String(period ?? "off");
  choice("#edit-change").value = state.periodAtOpening;
  const stand = change?.stand ?? null;
  $("#edit-change-state").hidden = stand === null;
  $("#edit-change-state").textContent = stand;
  const left = change?.left ?? null;
  $("#edit-key-left").hidden = left === null;
  $("#edit-key-left-text").textContent = left;
}

function periodChosen() {
  const { value } = choice("#edit-change");
  if ($("#edit-change-field").hidden || value === state.periodAtOpening)
    return "as-it-stood" satisfies ChosenPeriod;
  if (value === "30") return 30 satisfies ChosenPeriod;
  if (value === "90") return 90 satisfies ChosenPeriod;
  return "off" satisfies ChosenPeriod;
}

function renderThePasskey(entry: Entry | null, now: Date) {
  const passkey = entry && passkeyIn(entry);
  $("#edit-passkey").hidden = passkey === null;
  $("#edit-passkey").replaceChildren();
  $("#btn-delete").hidden = entry === null || passkey !== null;
  $("#btn-delete-with-its-passkey").hidden = passkey === null;
  if (passkey === null) return;
  const added = new Date(passkey.addedAt);
  $("#edit-passkey").append(
    h("span", {}, labelOfThePasskey),
    h("p", {}, passkey.rpId),
    Number.isNaN(added.getTime())
      ? ""
      : h("p", { class: "hint" }, sentenceOfTheAddition(added, now)),
  );
}

function fieldToStartAt(entry: Entry | null) {
  const name = input("#edit-name");
  const startsAtTheName = entry === null ? name.value === "" : isValue(entry);
  return startsAtTheName ? name : input("#edit-username");
}

function focusTheEditScreen(entry: Entry | null) {
  const firstOfTheUnsure =
    $("#edit-unsure").querySelector<HTMLButtonElement>("button");
  const startsWithTheUses = $("#edit-uses").hasChildNodes();
  if (startsWithTheUses) window.scrollTo(0, 0);
  (firstOfTheUnsure ?? fieldToStartAt(entry)).focus({
    preventScroll: startsWithTheUses,
  });
}

function renderTheUsesOf(edited: EntryInAFile | null) {
  $("#edit-uses").replaceChildren(
    ...(edited === null
      ? []
      : edited.file.uses.onTheEditScreenOf(edited.entry)),
  );
  $("#btn-record-of-the-key").hidden =
    edited === null || !edited.file.uses.hasALineOf(edited.entry);
}

function openEdit(edited: EntryInAFile | null) {
  show("edit");
  const now = new Date();
  const entry = edited?.entry ?? null;
  state.edited = edited;
  const onSupportedPage = pageSupport(pageUrl()) !== "unsupported";
  const pageOrigin = onSupportedPage ? new URL(pageUrl()).origin : "";

  $("#edit-title").textContent = entry ? "항목 편집" : "새 항목";
  places.show(state.files, edited);
  input("#edit-name").value = nameForTheForm(entry, onSupportedPage);
  input("#edit-url").value = entry
    ? entryAddress(entry)
    : siteLabel(pageOrigin);
  input("#edit-url").readOnly = entry
    ? !editControls(entry).includes("edit-address")
    : false;
  input("#edit-username").value = entry?.username ?? "";
  input("#edit-username").readOnly = entry
    ? !editControls(entry).includes("edit-username")
    : false;
  for (const field of ["#edit-url-field", "#edit-username-field"])
    $(field).hidden = entry !== null && isValue(entry);
  typeOfTheKey.show(entry);
  renderTheUnsurePassword(edited, now);
  renderTheUsesOf(edited);
  renderTheKeptPasswords(entry, now);
  renderTheChange(edited, now);
  $("#edit-saved").hidden =
    entry === null ||
    !editControls(entry).includes("reveal-password") ||
    !$("#edit-unsure").hidden;
  typedPassword.openFor(entry);
  textArea("#edit-notes").value = entry?.notes ?? "";
  renderThePasskey(entry, now);
  $("#btn-share").hidden = !edited || !canBeSent(edited);
  $("#share-panel").hidden = true;
  showMessage($("#edit-msg"), "");
  focusTheEditScreen(entry);
}

showAtAPress({
  place: $("#edit-saved-password"),
  button: button("#btn-reveal"),
  password: () => {
    const entry = state.edited?.entry;
    return entry && editControls(entry).includes("reveal-password")
      ? entry.password
      : null;
  },
  whenShown: touch,
});

function renderTheRecord() {
  const shown = state.shownInTheRecord;
  const uses = shown?.file.uses ?? usesOfEveryFile();
  $("#record").replaceChildren(
    ...(uses?.onTheRecordOf(shown?.entry ?? null) ?? []),
  );
}

function openTheRecordOf(shown: EntryInAFile | null) {
  state.shownInTheRecord = shown;
  show("record");
  renderTheRecord();
  window.scrollTo(0, 0);
}

function showWhatTheComputersTold() {
  if (!$("#screen-record").hidden) renderTheRecord();
  if (!$("#screen-edit").hidden) renderTheUsesOf(state.edited);
}

$("#btn-record").textContent = theRecordOfUses;
$("#btn-record-of-the-key").textContent = theRecordOfUses;
$("#record-title").textContent = theRecordOfUses;
$("#btn-record-back").textContent = backFromTheRecord;
$("#btn-record").addEventListener("click", () => openTheRecordOf(null));
$("#btn-record-of-the-key").addEventListener("click", () =>
  openTheRecordOf(state.edited),
);
$("#btn-record-back").addEventListener("click", () => {
  if (state.shownInTheRecord !== null) {
    openEdit(state.shownInTheRecord);
    return;
  }
  show("list");
  renderList();
});

$("#btn-add").addEventListener("click", () => openEdit(null));
$("#btn-cancel").addEventListener("click", () => {
  show("list");
  renderList();
});

async function moveToAnotherAccount(
  { file, entry: { id } }: EntryInAFile,
  target: FileInThePopup,
  form: FormWithAPlace,
) {
  const entry = await file.entryAsItStands(id);
  if (entry === null) return "changed-meanwhile" satisfies OutcomeOfASave;
  const moved = entryForAnotherAccount(entry, form);
  await mutate(target, (entries) => [...entries, moved]);
  try {
    await mutate(file, (entries) => withoutTheEntry(entries, id));
    return "saved" satisfies OutcomeOfASave;
  } catch (error) {
    console.error(error);
    return "left-where-it-was" satisfies OutcomeOfASave;
  }
}

async function saveIn(
  target: FileInThePopup,
  edited: EntryInAFile | null,
  form: FormWithAPlace,
) {
  if (edited !== null && edited.file !== target)
    return moveToAnotherAccount(edited, target, form);
  const id = edited?.entry.id ?? null;
  const saved = (entries: Entry[]) => saveEntry(entries, id, form);
  return (await mutate(
    target,
    id === null ? saved : forTheEntryInUse(id, saved),
  ))
    ? ("saved" satisfies OutcomeOfASave)
    : ("changed-meanwhile" satisfies OutcomeOfASave);
}

$("#form-edit").addEventListener("submit", async (event) => {
  event.preventDefault();
  typedPassword.conceal();
  const msg = $("#edit-msg");
  const { edited } = state;
  const url = addressOfTheForm(edited?.entry, input("#edit-url").value.trim());
  if (url === null) {
    showMessage(
      msg,
      "사이트 주소를 읽을 수 없어요. example.com처럼 입력해 주세요",
    );
    return;
  }
  const password = typedPassword.value;
  if (!password && !edited) {
    showMessage(msg, "비밀번호를 입력해 주세요");
    return;
  }

  const { file, company } = places.chosen();
  const { recipes, issuers } = edited?.file ?? file;
  const form = {
    title: input("#edit-name").value.trim(),
    url,
    username: input("#edit-username").value.trim(),
    notes: textArea("#edit-notes").value,
    password,
    company,
    change: { chosen: periodChosen(), recipes, issuers },
    typeAndConfirmation: typeOfTheKey.chosen(),
  } satisfies FormWithAPlace;
  let outcome: OutcomeOfASave;
  try {
    outcome = await busy(button("#btn-save"), "저장 중…", () =>
      saveIn(file, edited, form),
    );
  } catch (error) {
    showMessage(msg, errorMessage(error));
    return;
  }
  if (state.dek === null) return;
  if (outcome === "changed-meanwhile") {
    showMessage(msg, theVaultChangedBeforeTheSave);
    return;
  }
  tellOfTheMovedEntry(outcome === "saved" ? null : theMovedEntryIsLeft);
  show("list");
  renderList();
  if (outcome === "saved") toast("저장했어요");
});

async function deleteTheEditedEntry() {
  if (state.edited === null) return;
  const { file, entry } = state.edited;
  const isDeleted = await mutate(
    file,
    forTheEntryInUse(entry.id, (entries) => withoutTheEntry(entries, entry.id)),
  );
  if (state.dek === null) return;
  if (!isDeleted) {
    showMessage($("#edit-msg"), theVaultChangedBeforeTheDeletion);
    return;
  }
  tellOfTheMovedEntry(null);
  show("list");
  renderList();
  toast("삭제했어요");
}

armedClick(button("#btn-delete"), "한 번 더 누르면 삭제", deleteTheEditedEntry);

$("#btn-delete-with-its-passkey").addEventListener("click", async () => {
  const isConfirmed = await question.ask({
    text: thePasskeyGoesWithTheEntry,
    confirm: deleteTheEntry,
  });
  if (isConfirmed) await deleteTheEditedEntry();
});

$("#btn-share").addEventListener("click", () => {
  const panel = $("#share-panel");
  panel.hidden = !panel.hidden;
  if (panel.hidden) return;
  $("#share-panel-devices").replaceChildren(
    ...deviceButtons(async (d) => {
      const id = state.edited?.entry.id;
      const btn = $("#share-panel-devices").querySelector<HTMLElement>(
        `[data-device="${d.id}"]`,
      );
      if (!id || !btn) return;
      if (await sendEntries([id], d, btn)) panel.hidden = true;
    }),
  );
  panel.scrollIntoView({ block: "nearest" });
});

const millisecondsAnApplyIsShown = 10 * 60_000;

async function renderUpdateBar() {
  const bar = $("#update-bar");
  const recent = await lastApply().catch(() => null);
  const appliedJustNow =
    recent && Date.now() - plain(recent.at) < millisecondsAnApplyIsShown;
  if (appliedJustNow) {
    $("#update-text").textContent = recent.message;
    $("#btn-app-update").hidden = recent.ok;
    bar.hidden = false;
    if (recent.ok) return;
  }
  const status = await requestStatus().catch(() => null);
  const text = bannerText(status);
  if (!text) return;
  $("#update-text").textContent = text;
  $("#btn-app-update").hidden = false;
  bar.hidden = false;
}

$("#btn-app-update").addEventListener("click", async () => {
  await busy(button("#btn-app-update"), "받는 중…", async () => {
    $("#update-text").textContent =
      "새 버전을 받아 서명을 확인하고 있어요. 관리자 확인 창이 열리면 허용해 주세요";
    const r = await requestApply().catch((err: unknown) => ({
      ok: false,
      message: errorMessage(err),
      at: Date.now(),
    }));
    $("#update-text").textContent = r.message;
    if (r.ok) $("#btn-app-update").hidden = true;
  });
});

$("#btn-lock").addEventListener("click", async () => {
  await lock();
  showLocked();
});
$("#btn-settings").addEventListener("click", () => openOptions());
$("#btn-setup").addEventListener("click", () => openOptions("#setup"));
$("#btn-restore").addEventListener("click", () => openOptions("#restore"));
$("#btn-passkey").addEventListener("click", () => openOptions("#passkey"));
$("#btn-recover").addEventListener("click", () => openOptions("#recover"));
$("#btn-reconnect").addEventListener("click", () => init());

onLockStateChange((unlocked) => {
  if (!unlocked && state.dek) showLocked("금고가 자동으로 잠겼어요");
  else if (unlocked && !state.dek) void init();
});

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "local") return;
  const changed = state.files.filter(({ vault }) =>
    [nameOfTheSettingsOfTheKeysOf(vault), nameOfTheConnectionOf(vault)].some(
      (name) => name in changes,
    ),
  );
  await Promise.all(changed.map((file) => file.readTheSettings()));
  if (changed.length > 0) typeOfTheKey.sayWhatTheTypeGives();
});

void init();
void renderUpdateBar();

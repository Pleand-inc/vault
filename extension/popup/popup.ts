import { CardsOfTheApprovals } from "chrome-vault/popup/approvals";
import { drawTheChangedSettings } from "chrome-vault/popup/changed-settings";
import {
  concealTheShownPassword,
  rowOfAPassword,
  showAtAPress,
} from "chrome-vault/popup/password-rows";
import { TypeOnTheEditScreen } from "chrome-vault/popup/type-of-a-key";
import { UsesInThePopup } from "chrome-vault/popup/uses";
import {
  bannerText,
  lastApply,
  requestApply,
  requestStatus,
} from "chrome-vault/src/app-update";
import { fillCredentials } from "chrome-vault/src/autofill";
import type { FillReason } from "chrome-vault/src/autofill";
import { periodOfTheKeyChange } from "chrome-vault/src/choice-of-a-key-change";
import {
  connectedDeviceOf,
  nameOfTheConnectionOf,
} from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  addressOfTheForm,
  editControls,
  entryAddress,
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
import { settingsOfTheKeysOn } from "chrome-vault/src/kept-settings-of-the-keys";
import { issuersOfADevice } from "chrome-vault/src/keys-to-change";
import type { IssuersOfADevice } from "chrome-vault/src/keys-to-change";
import { messageThatTheMarksWereSeen } from "chrome-vault/src/marks-seen";
import { approvalsReachedBy } from "chrome-vault/src/messages-of-the-approvals";
import { entriesInUse, withoutTheEntry } from "chrome-vault/src/moves";
import { passkeyIn } from "chrome-vault/src/passkey-of-a-service";
import {
  linkToAForgottenPassword,
  makeAMasterPassword,
  sentenceOfTheAddition,
} from "chrome-vault/src/passkey-words";
import {
  companiesOnThisDevice,
  descriptionOfThePlace,
  labelOfThePlace,
  marksOfTheRow,
  placesFor,
} from "chrome-vault/src/places-of-an-entry";
import type { CompanyOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import { questionOfThePage } from "chrome-vault/src/question";
import { recipesOfADevice, recipesOfTheBuild } from "chrome-vault/src/recipes";
import type { RecipesOfADevice } from "chrome-vault/src/recipes";
import type { DeviceSummary } from "chrome-vault/src/share-agent";
import {
  shareCall,
  shareDevices,
  shareSend,
} from "chrome-vault/src/share-client";
import {
  entryFillability,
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
  updateVault,
} from "chrome-vault/src/store";
import { issuersOfThisDevice, storageOf } from "chrome-vault/src/this-device";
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
  isMaker,
  readEntries,
  unlockWithPassword,
  usablePasskeysOf,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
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
import { wordsOfTheShopsOn } from "chrome-vault/src/words-of-the-shops";
import {
  backFromTheRecord,
  theRecordOfUses,
} from "chrome-vault/src/words-of-uses";
import { plain } from "code-checks/values/kind";

class PopupState {
  dek: Bytes | null = null;
  holder: OpenVault | null = null;
  entries: Entry[] = [];
  companies: CompanyOnThisDevice[] = [];
  activeTabAtOpening: chrome.tabs.Tab | undefined;
  editingId: string | null = null;
  idOfTheRecord: string | null = null;
  connectedDevices: DeviceSummary[] = [];
  idsPickedToSend: Set<string> | null = null;
  recipes: RecipesOfADevice | null = null;
  issuers: IssuersOfADevice | null = null;
  isConnected = false;
  periodAtOpening = "off";
}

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
  background: approvalsReachedBy((message) =>
    chrome.runtime.sendMessage(message),
  ),
  question,
  use: () => void touch(),
});

const uses = new UsesInThePopup({
  held: () => state.issuers,
  now: () => new Date(),
});

const typeOfTheKey = new TypeOnTheEditScreen();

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
  $("#btn-record").hidden = name !== "list" || !uses.holdsAKey();
  $("#edit-unsure").replaceChildren();
  $("#edit-kept").replaceChildren();
  concealTheShownPassword();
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
  state.holder = null;
  state.entries = [];
  state.idsPickedToSend = null;
  question.close();
  approvals.close();
  show("locked");
  showMessage($("#unlock-msg"), message, "warn");
  focusTheFirstWayToOpen();
}

async function enter(dek: Bytes) {
  state.dek = dek;
  const built = await recipesOfTheBuild();
  try {
    const vault = await vaultOfTheFile();
    if (!vault) throw new Error("금고 파일이 없어요");
    state.entries = entriesInUse(await readEntries(vault, dek));
    await uses.take(state.entries);
    const holder = {
      kind: "open",
      keyOfTheFile: dek,
      vault: vault.id,
      storage: storageOf(chrome.storage.local),
    } satisfies OpenVault;
    state.companies = await companiesOnThisDevice(holder);
    const words = await wordsOfTheShopsOn(holder);
    state.recipes = recipesOfADevice(words, built);
    state.issuers = issuersOfADevice(words, issuersOfThisDevice);
    state.isConnected = (await connectedDeviceOf(holder)) !== null;
    state.holder = holder;
    typeOfTheKey.follow(await settingsOfTheKeysOn(holder));
  } catch {
    await lock();
    showLocked("금고가 바뀌었어요. 잠금을 다시 해제해 주세요");
    return;
  }
  await touch();
  shareCall({ type: "share-seen" }).catch(() => undefined);
  chrome.runtime
    .sendMessage(messageThatTheMarksWereSeen)
    .catch(() => undefined);
  state.connectedDevices = await shareDevices().catch(() => []);
  renderList();
  show("list");
  input("#search").focus();
  approvals.open();
}

async function mutate(change: (entries: Entry[]) => Entry[]) {
  const dek = state.dek;
  if (!dek) {
    showLocked();
    return false;
  }
  let next = new Array<Entry>();
  let isChanged = false;
  await updateVault(async (vault) => {
    if (!vault)
      throw new Error("금고 파일이 사라졌어요. 팝업을 다시 열어 주세요");
    const entries = await readEntries(vault, dek);
    next = change(entries);
    isChanged = next !== entries;
    return isChanged ? writeEntries(vault, dek, next) : vault;
  });
  state.entries = entriesInUse(next);
  await uses.take(state.entries);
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
      await enter(dek);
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
} satisfies Record<FillReason, string>;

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

interface Row {
  e: Entry;
  fit: Fillability;
}

const byTitle = (a: Row, b: Row) => inTheOrderOfTheList(a.e, b.e);

function renderList() {
  renderSiteBar();
  const list = $("#list");
  const query = input("#search").value.trim().toLowerCase();
  const matchesQuery = (e: Entry) =>
    !query ||
    [e.title, e.username, siteLabel(e.url), e.notes].some((v) =>
      v?.toLowerCase().includes(query),
    );

  const canBeShown = (e: Entry) => !state.idsPickedToSend || !isMaker(e);

  const rows = state.entries
    .filter((e) => canBeShown(e) && matchesQuery(e))
    .map((e) => ({ e, fit: entryFillability(e, pageUrl()) }) satisfies Row);
  const here = rows.filter((r) => r.fit === "ok").toSorted(byTitle);
  const rest = rows.filter((r) => r.fit !== "ok").toSorted(byTitle);

  $("#btn-select").hidden =
    !state.entries.length || Boolean(state.idsPickedToSend);
  renderSendBar();
  list.replaceChildren();
  if (!state.entries.length) {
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
    list.append(
      h("div", { class: "group-label" }, "이 사이트"),
      ...here.map(entryRow),
    );
  if (rest.length)
    list.append(
      h("div", { class: "group-label" }, here.length ? "다른 항목" : "전체"),
      ...rest.map(entryRow),
    );
}

function isCheckedBox(target: EventTarget | null) {
  return target instanceof HTMLInputElement && target.checked;
}

function entryRow({ e, fit }: Row) {
  const sub = entrySubtitle(e);
  const controls = listControls(e, fit);
  const from =
    typeof e.receivedFrom === "string" && e.receivedFrom ? e.receivedFrom : "";
  const picked = state.idsPickedToSend;
  const marks = marksOfTheRow(e, state.companies, new Date());
  const marksToChange = uses.marksToChangeOnTheRowOf(e, [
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
            openEdit(e);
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
      (marks.company !== null ||
        marks.passkey !== null ||
        marksToChange.length > 0) &&
        h(
          "div",
          { class: "entry-marks" },
          [marks.company, marks.passkey].map(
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
              onclick: () => fill(e, e.password),
            },
            "채우기",
          ),
        controls.includes("copy-username") &&
          h(
            "button",
            {
              class: "btn btn-sm",
              title: "아이디 복사",
              onclick: () => copy(e.username ?? "", "아이디"),
            },
            "ID",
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

async function fill(entry: Entry, password: string) {
  const tab = state.activeTabAtOpening;
  if (!tab?.id || !tab.url || entryFillability(entry, tab.url) !== "ok") {
    toast("이 페이지에는 채울 수 없어요");
    return;
  }
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fillCredentials,
      args: [new URL(tab.url).origin, entry.username ?? "", password],
    });
    const result = injection?.result;
    if (result?.ok) {
      await touch();
      window.close();
      return;
    }
    toast((result && FILL_ERRORS[result.reason]) ?? "채우지 못했어요");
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

function renderThePlaces(entry: Entry | null) {
  const places = placesFor(entry, state.companies);
  $("#edit-place-field").hidden = places.length === 0;
  choice("#edit-place").replaceChildren(
    ...places.map(({ company, name }) =>
      h("option", { value: company ?? "" }, name),
    ),
  );
  choice("#edit-place").value = entry?.company ?? "";
}

async function settle(answer: AnswerOfAPerson, pressed: HTMLButtonElement) {
  const isSettled = await busy(pressed, "저장 중…", () =>
    mutate((entries) =>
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

function renderTheUnsurePassword(entry: Entry | null, now: Date) {
  const isUnsure =
    entry !== null && standOfThePassword(entry, now) === "unsure";
  const unsure = isUnsure ? passwordBeingSetIn(entry)?.password : undefined;
  $("#edit-unsure").hidden = unsure === undefined;
  if (entry === null || unsure === undefined) return;
  const isAtItsSite = entryFillability(entry, pageUrl()) === "ok";
  const rowOf = (name: string, password: string) =>
    rowOfAPassword({
      name,
      until: null,
      password,
      fill: isAtItsSite ? () => void fill(entry, password) : null,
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

const changeOfALogin = (login: Entry, now: Date) => ({
  period: periodOfTheChange(login, state.recipes),
  label: labelOfThePasswordChange,
  description: descriptionOfThePasswordChange,
  stand: howTheChangeStands(login, state, now),
  left: null,
});

const changeOfAKey = (key: Entry, now: Date) => ({
  period: periodOfTheKeyChange(key, state),
  label: labelOfTheKeyChange,
  description: descriptionOfTheKeyChange,
  stand: howTheChangeOfAKeyStands(key, state, now),
  left: whatIsLeftOfAKey(key),
});

function changeOf(entry: Entry, now: Date) {
  return isKey(entry) ? changeOfAKey(entry, now) : changeOfALogin(entry, now);
}

function renderTheChange(entry: Entry | null, now: Date) {
  const change = entry && changeOf(entry, now);
  const period = change?.period ?? null;
  $("#edit-change-field").hidden = period === null;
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
  if (value === state.periodAtOpening)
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

function focusTheEditScreen(entry: Entry | null) {
  const firstOfTheUnsure =
    $("#edit-unsure").querySelector<HTMLButtonElement>("button");
  const startsWithTheUses = $("#edit-uses").hasChildNodes();
  if (startsWithTheUses) window.scrollTo(0, 0);
  (firstOfTheUnsure ?? input(entry ? "#edit-username" : "#edit-name")).focus({
    preventScroll: startsWithTheUses,
  });
}

function renderTheUsesOf(entry: Entry | null) {
  $("#edit-uses").replaceChildren(
    ...(entry === null ? [] : uses.onTheEditScreenOf(entry)),
  );
  $("#btn-record-of-the-key").hidden =
    entry === null || !uses.hasALineOf(entry);
}

function openEdit(entry: Entry | null) {
  show("edit");
  const now = new Date();
  state.editingId = entry?.id ?? null;
  const onSupportedPage = pageSupport(pageUrl()) !== "unsupported";
  const pageOrigin = onSupportedPage ? new URL(pageUrl()).origin : "";

  $("#edit-title").textContent = entry ? "항목 편집" : "새 항목";
  renderThePlaces(entry);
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
  typeOfTheKey.show(entry);
  renderTheUnsurePassword(entry, now);
  renderTheUsesOf(entry);
  renderTheKeptPasswords(entry, now);
  renderTheChange(entry, now);
  $("#edit-saved").hidden =
    entry === null ||
    !editControls(entry).includes("reveal-password") ||
    !$("#edit-unsure").hidden;
  for (const id of ["#edit-password", "#edit-password2"]) {
    input(id).value = "";
    input(id).placeholder = entry ? "바꾸지 않으려면 비워 두세요" : "";
  }
  textArea("#edit-notes").value = entry?.notes ?? "";
  renderThePasskey(entry, now);
  $("#btn-share").hidden = !entry || isMaker(entry);
  $("#share-panel").hidden = true;
  showMessage($("#edit-msg"), "");
  focusTheEditScreen(entry);
}

showAtAPress({
  place: $("#edit-saved-password"),
  button: button("#btn-reveal"),
  password: () => {
    const entry = state.entries.find((x) => x.id === state.editingId);
    return entry && editControls(entry).includes("reveal-password")
      ? entry.password
      : null;
  },
  whenShown: touch,
});

$("#edit-place-label").textContent = labelOfThePlace;
$("#edit-place-hint").textContent = descriptionOfThePlace;

const entryWith = (identifier: string | null) =>
  state.entries.find(({ id }) => id === identifier) ?? null;

function openTheRecordOf(entry: Entry | null) {
  state.idOfTheRecord = entry?.id ?? null;
  show("record");
  $("#record").replaceChildren(...uses.onTheRecordOf(entry));
  window.scrollTo(0, 0);
}

$("#btn-record").textContent = theRecordOfUses;
$("#btn-record-of-the-key").textContent = theRecordOfUses;
$("#record-title").textContent = theRecordOfUses;
$("#btn-record-back").textContent = backFromTheRecord;
$("#btn-record").addEventListener("click", () => openTheRecordOf(null));
$("#btn-record-of-the-key").addEventListener("click", () =>
  openTheRecordOf(entryWith(state.editingId)),
);
$("#btn-record-back").addEventListener("click", () => {
  const entry = entryWith(state.idOfTheRecord);
  if (entry !== null) {
    openEdit(entry);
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

$("#form-edit").addEventListener("submit", async (event) => {
  event.preventDefault();
  const msg = $("#edit-msg");
  const editing = state.entries.find((x) => x.id === state.editingId);
  const url = addressOfTheForm(editing, input("#edit-url").value.trim());
  if (url === null) {
    showMessage(
      msg,
      "사이트 주소를 읽을 수 없어요. example.com처럼 입력해 주세요",
    );
    return;
  }
  const id = state.editingId;
  const password = input("#edit-password").value;
  if (!password && !id) {
    showMessage(msg, "비밀번호를 입력해 주세요");
    return;
  }
  if (password !== input("#edit-password2").value) {
    showMessage(
      msg,
      "두 번 입력한 비밀번호가 달라요. 같은 비밀번호를 입력해 주세요",
    );
    return;
  }

  const form = {
    title: input("#edit-name").value.trim(),
    url,
    username: input("#edit-username").value.trim(),
    notes: textArea("#edit-notes").value,
    password,
    company: choice("#edit-place").value || null,
    change: {
      chosen: periodChosen(),
      recipes: state.recipes,
      issuers: state.issuers,
    },
    typeAndConfirmation: typeOfTheKey.chosen(),
  } satisfies FormWithAPlace;
  const saved = (entries: Entry[]) => saveEntry(entries, id, form);
  const isSaved = await busy(button("#btn-save"), "저장 중…", () =>
    mutate(id === null ? saved : forTheEntryInUse(id, saved)),
  );
  if (state.dek === null) return;
  if (!isSaved) {
    showMessage(msg, theVaultChangedBeforeTheSave);
    return;
  }
  show("list");
  renderList();
  toast("저장했어요");
});

async function deleteTheEditedEntry() {
  const id = state.editingId;
  if (id === null) return;
  const isDeleted = await mutate(
    forTheEntryInUse(id, (entries) => withoutTheEntry(entries, id)),
  );
  if (state.dek === null) return;
  if (!isDeleted) {
    showMessage($("#edit-msg"), theVaultChangedBeforeTheDeletion);
    return;
  }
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
      const id = state.editingId;
      const btn = $("#share-panel-devices").querySelector<HTMLElement>(
        `[data-device="${d.id}"]`,
      );
      if (!id || !btn) return;
      if (await sendEntries([id], d, btn)) panel.hidden = true;
    }),
  );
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
  const { holder } = state;
  if (area !== "local" || holder === null) return;
  const names = [
    nameOfTheSettingsOfTheKeysOf(holder.vault),
    nameOfTheConnectionOf(holder.vault),
  ];
  if (names.some((name) => name in changes))
    typeOfTheKey.follow(await settingsOfTheKeysOn(holder));
});

void init();
void renderUpdateBar();

import { tab as tabKind } from "chrome-vault/src/kinds-of-numbers";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const nameOfTheTab = "tab-whose-icon-opened-the-popup";
const longestWaitForThePage = milliseconds.of(5_000);

export async function openThePopupForAPressIn(tab: Tab) {
  await chrome.storage.session.set({ [nameOfTheTab]: plain(tab) });
  try {
    await chrome.action.openPopup();
  } catch (error) {
    await chrome.storage.session.remove(nameOfTheTab);
    throw error;
  }
}

export async function takeTheTabOfThePress() {
  const { [nameOfTheTab]: kept } =
    await chrome.storage.session.get(nameOfTheTab);
  await chrome.storage.session.remove(nameOfTheTab);
  return tabKind.is(kept) ? kept : null;
}

const answerOfThePageIn = (tab: Tab) =>
  chrome.tabs
    .sendMessage<VaultMessageToGoOn, unknown>(
      plain(tab),
      { type: "go-on-after-the-unlock" },
      { frameId: 0 },
    )
    .then(
      (answer) =>
        answer === "takes-a-new-password" ? answer : answer === true,
      () => false,
    );

export const howThePageGoesOnIn = (tab: Tab) =>
  new Promise<VaultAnswerToGoOn>((resolve) => {
    const timer = setTimeout(
      () => resolve(false),
      plain(longestWaitForThePage),
    );
    void answerOfThePageIn(tab).then((answer) => {
      clearTimeout(timer);
      resolve(answer);
    });
  });

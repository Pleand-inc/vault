import { colorsOfThePart } from "chrome-vault/src/colors-in-a-page";
import { momentOfAPage } from "chrome-vault/src/kinds-of-numbers";
import {
  keepTheFocusInThePage,
  keepWhatFollowsThePress,
  trustworthyClick,
} from "chrome-vault/src/presses-in-a-page";
import { plain } from "code-checks/values/kind";

export const elementOfTheQuestion = "vault-login-question";

const distanceFromTheEdges = 8;
const timeAtItsPlace = 500;

const sentences = {
  keep: "이 로그인을 금고에 저장할까요?",
  change: "금고에 있는 비밀번호를 이 비밀번호로 바꿀까요?",
} as const satisfies Record<VaultQuestionOfALogin["kind"], string>;

const wordsOfAYes = {
  keep: "저장",
  change: "바꾸기",
} as const satisfies Record<VaultQuestionOfALogin["kind"], string>;

const itWasNotSaved = "저장하지 못했어요. 다시 눌러 주세요";

const styles = `
  ${colorsOfThePart("question")}
  .question{box-sizing:border-box;width:min(320px,calc(100vw - 16px));padding:12px;
    font:13px/1.5 system-ui,-apple-system,'Apple SD Gothic Neo',sans-serif;background:var(--surface);color:var(--text);
    border:1px solid var(--border);border-radius:10px;box-shadow:0 6px 24px rgb(0 0 0/.18);word-break:keep-all;overflow-wrap:anywhere}
  .head{font-size:11px;color:var(--muted);margin-bottom:4px}
  p{margin:0}
  .sentence{font-weight:600;text-wrap:balance}
  .whose{color:var(--muted)}
  .buttons{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:12px}
  .buttons[hidden]{display:none}
  button{all:unset;box-sizing:border-box;min-height:32px;padding:6px 12px;border-radius:8px;cursor:pointer;font-weight:500;color:var(--accent)}
  button[hidden]{display:none}
  button:hover{background:var(--accent-soft)}
  .not-at-this-site{margin:0 auto 0 -4px;padding:6px 4px;color:var(--muted)}
  .yes{background:var(--accent);color:var(--accent-text)}
  .yes:hover{background:var(--accent-hover)}
  button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
` as const;

function partWith<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className: string,
) {
  const part = document.createElement(tag);
  part.className = className;
  return part;
}

export class QuestionInAPage {
  private readonly host = document.createElement(elementOfTheQuestion);
  private readonly root = this.host.attachShadow({ mode: "closed" });
  private readonly whole = partWith("div", "question");
  private readonly sentence = partWith("p", "sentence");
  private readonly whose = partWith("p", "whose");
  private readonly buttons = partWith("div", "buttons");
  private readonly yes = partWith("button", "yes");
  private readonly no = partWith("button", "no");
  private readonly notAtThisSite = partWith("button", "not-at-this-site");
  private atItsPlaceSince = momentOfAPage.of(performance.now());
  private focusedBefore: HTMLElement | null = null;
  private readonly answer: (answer: VaultAnswerToAQuestion) => void;

  constructor(answer: (answer: VaultAnswerToAQuestion) => void) {
    this.answer = answer;
    this.host.style.cssText = `all:initial;position:fixed;z-index:2147483647;top:${distanceFromTheEdges}px;right:${distanceFromTheEdges}px;`;
    const style = document.createElement("style");
    style.textContent = styles;
    const head = partWith("div", "head");
    head.textContent = "vault";
    const status = document.createElement("div");
    status.setAttribute("role", "status");
    status.append(this.sentence, this.whose);
    this.notAtThisSite.textContent = "이 사이트는 묻지 않기";
    this.no.textContent = "닫기";
    for (const button of [this.notAtThisSite, this.no, this.yes]) {
      button.type = "button";
      this.buttons.append(button);
    }
    this.whole.append(head, status, this.buttons);
    this.root.append(style, this.whole);
    this.listen();
    document.documentElement.append(this.host);
  }

  private listen() {
    this.whole.addEventListener("mousedown", keepTheFocusInThePage);
    for (const [button, answer] of [
      [this.notAtThisSite, "not-at-this-site"],
      [this.no, "no"],
      [this.yes, "yes"],
    ] as const)
      button.addEventListener("click", (event) => {
        keepWhatFollowsThePress(event);
        if (this.canTrust(event)) this.answer(answer);
      });
    this.whole.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && event.isTrusted) this.answer("no");
    });
    this.whole.addEventListener("focusin", ({ relatedTarget }) => {
      if (
        relatedTarget instanceof HTMLElement &&
        !this.whole.contains(relatedTarget)
      )
        this.focusedBefore = relatedTarget;
    });
  }

  private isAtItsPlace() {
    const { top, right, width, height } = this.host.getBoundingClientRect();
    const { clientWidth } = document.documentElement;
    const { offsetWidth, offsetHeight } = this.whole;
    return [
      top - distanceFromTheEdges,
      clientWidth - right - distanceFromTheEdges,
      width - offsetWidth,
      height - offsetHeight,
    ].every((difference) => Math.abs(difference) <= 1);
  }

  look() {
    if (!this.isAtItsPlace())
      this.atItsPlaceSince = momentOfAPage.of(performance.now());
  }

  private canTrust(event: MouseEvent) {
    this.look();
    return (
      performance.now() - plain(this.atItsPlaceSince) >= timeAtItsPlace &&
      trustworthyClick(this.host, event)
    );
  }

  ask({ kind, whose }: VaultQuestionOfALogin) {
    this.sentence.textContent = sentences[kind];
    this.whose.textContent = whose;
    this.yes.textContent = wordsOfAYes[kind];
    this.notAtThisSite.hidden = kind !== "keep";
  }

  sayThatItWasNotSaved() {
    this.sentence.textContent = itWasNotSaved;
  }

  sayAtTheEnd(text: string) {
    this.giveTheFocusBack();
    this.buttons.hidden = true;
    this.whose.textContent = "";
    this.sentence.textContent = text;
  }

  private giveTheFocusBack() {
    if (this.root.activeElement !== null) this.focusedBefore?.focus();
  }

  remove() {
    this.giveTheFocusBack();
    this.host.remove();
  }
}

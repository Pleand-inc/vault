import { FieldsOfThePage, pressOf } from "chrome-vault/src/login-in-the-fields";
import { hearThePressesFirst } from "chrome-vault/src/presses-in-a-page";
import {
  QuestionInAPage,
  elementOfTheQuestion,
} from "chrome-vault/src/question-in-a-page";

type StandOfAWait = "form-stands" | "arrived";

type Stand =
  | StandOfAWait
  | "idle"
  | "asking"
  | "asked"
  | "answering"
  | "answered";

const timeWithoutAPassword = 1000;
const timeBetweenLooks = 100;
const timeOfTheLastWord = 4000;

const lastWords = {
  kept: "저장했어요",
  changed: "바꿨어요",
  "held-already": "이미 금고에 있어요",
  "site-left": "이제 이 사이트에서는 묻지 않아요. 설정에서 바꿀 수 있어요",
} as const;

function isAlive() {
  try {
    return Boolean(chrome.runtime?.id);
  } catch {
    return false;
  }
}

async function send<Message extends VaultMessageOfATypedLogin>(
  message: Message,
) {
  const reply = await chrome.runtime
    .sendMessage<
      Message,
      VaultAnswersToATypedLogin[Message["type"]] | undefined
    >(message)
    .catch(() => undefined);
  return reply ?? null;
}

class TypedLoginOfThePage {
  private readonly fields = new FieldsOfThePage();
  private stand: Stand = "idle";
  private askedForAPasswordAt = 0;
  private looks: ReturnType<typeof setInterval> | undefined;
  private question: QuestionInAPage | undefined;

  rest() {
    this.stand = "idle";
    clearInterval(this.looks);
    this.looks = undefined;
    this.question?.remove();
    this.question = undefined;
  }

  private end() {
    this.rest();
    void send({ type: "typed-login-ended" });
  }

  private begin(stand: StandOfAWait) {
    this.rest();
    this.stand = stand;
    this.askedForAPasswordAt = performance.now();
    this.looks = setInterval(() => this.look(), timeBetweenLooks);
  }

  private look() {
    if (!isAlive()) {
      this.rest();
      return;
    }
    if (this.stand === "answered") return;
    if (this.fields.askForAPassword()) {
      if (this.stand === "form-stands")
        this.askedForAPasswordAt = performance.now();
      else this.end();
      return;
    }
    this.question?.look();
    const isWaiting = this.stand === "form-stands" || this.stand === "arrived";
    const time = performance.now() - this.askedForAPasswordAt;
    if (isWaiting && time >= timeWithoutAPassword) void this.ask();
  }

  private async ask() {
    this.stand = "asking";
    const asked = await send({ type: "typed-login-asks" });
    if (this.stand !== "asking") return;
    if (asked === null) this.rest();
    else this.show(asked);
  }

  private show(asked: VaultQuestionOfALogin) {
    this.question ??= new QuestionInAPage((answer) => {
      void this.answer(answer);
    });
    this.question.ask(asked);
    this.stand = "asked";
    globalThis.vaultCloseTheBoxOfAMadePassword?.();
  }

  private async answer(answer: VaultAnswerToAQuestion) {
    if (this.stand !== "asked") return;
    this.stand = "answering";
    const outcome = await send({ type: "typed-login-answered", answer });
    if (this.stand === "answering") this.take(outcome ?? { kind: "failed" });
  }

  private take(outcome: VaultOutcomeOfAnAnswer) {
    switch (outcome.kind) {
      case "asks":
        this.show(outcome.question);
        break;
      case "failed":
        this.stand = "asked";
        this.question?.sayThatItWasNotSaved();
        break;
      case "over":
        this.rest();
        break;
      default:
        this.sayAtTheEnd(lastWords[outcome.kind]);
    }
  }

  private sayAtTheEnd(text: string) {
    this.stand = "answered";
    const { question } = this;
    question?.sayAtTheEnd(text);
    setTimeout(() => {
      if (this.question === question) this.rest();
    }, timeOfTheLastWord);
  }

  handOver(pressed: Element) {
    const login = this.fields.loginBeside(pressed);
    if (login === null) return;
    this.begin("form-stands");
    void send({ type: "typed-login-taken", login });
  }

  leaveTheForm() {
    if (this.stand === "form-stands" && this.fields.askForAPassword())
      this.end();
  }

  arrive() {
    if (this.stand === "idle") this.begin("arrived");
  }

  endWithoutAWord() {
    if (this.stand !== "answered") this.rest();
  }
}

(() => {
  if (globalThis.vaultTypedLoginStarted) return;
  globalThis.vaultTypedLoginStarted = true;
  hearThePressesFirst();
  for (const left of document.querySelectorAll(elementOfTheQuestion))
    left.remove();

  const typedLogin = new TypedLoginOfThePage();
  let isInAPress = false;

  function takeAClick(event: MouseEvent) {
    if (!event.isTrusted || !isAlive()) return;
    const { kind, pressed } = pressOf(event);
    if (kind === "button") {
      typedLogin.handOver(pressed);
      return;
    }
    if (kind !== "none") {
      typedLogin.leaveTheForm();
      return;
    }
    isInAPress = true;
    setTimeout(() => {
      isInAPress = false;
    });
  }

  function takeASubmit({ target }: SubmitEvent) {
    if (isInAPress && target instanceof HTMLFormElement)
      typedLogin.handOver(target);
  }

  function takeAKey(event: KeyboardEvent) {
    if (!event.isTrusted || event.key !== "Enter" || event.isComposing) return;
    const [field] = event.composedPath();
    if (field instanceof HTMLInputElement && isAlive())
      typedLogin.handOver(field);
  }

  addEventListener("click", takeAClick, { capture: true });
  addEventListener("submit", takeASubmit, { capture: true });
  addEventListener("keydown", takeAKey, { capture: true });
  addEventListener(
    "input",
    ({ isTrusted }) => {
      if (isTrusted) typedLogin.leaveTheForm();
    },
    { capture: true },
  );
  addEventListener("pagehide", () => typedLogin.rest());

  chrome.runtime.onMessage.addListener(
    ({ type }: VaultMessageOnATypedLogin | VaultMessageToTheIcon) => {
      if (type === "typed-login-waits") typedLogin.arrive();
      if (type === "typed-login-over") typedLogin.endWithoutAWord();
    },
  );
})();

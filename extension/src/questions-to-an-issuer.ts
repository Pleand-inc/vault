import type { DeviceThatChanges } from "chrome-vault/src/file-of-a-change";
import type {
  AnswerAboutAValue,
  Issuer,
  NoAnswer,
} from "chrome-vault/src/issuers";
import { Stopped } from "chrome-vault/src/stopped";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const longestTimeOfTheQuestions = 2 * 60_000;
const timeBetweenTwoQuestions = milliseconds.of(5_000);

export type MakerOfAnAccount =
  | { kind: "maker"; value: string }
  | { kind: "none" }
  | NoAnswer;

export class QuestionsToAnIssuer {
  readonly issuer: Issuer;
  private readonly device: DeviceThatChanges;

  constructor(device: DeviceThatChanges, issuer: Issuer) {
    this.device = device;
    this.issuer = issuer;
  }

  async about(value: string) {
    if ((await this.device.keyOfTheFile()) === null)
      throw new Stopped("locked");
    return this.issuer.about(value);
  }

  aboutUntil(value: string, isEnough: (answer: AnswerAboutAValue) => boolean) {
    return this.askedUntil(() => this.about(value), isEnough);
  }

  async askedUntil<Answer>(
    ask: () => Promise<Answer>,
    isEnough: (answer: Answer) => boolean,
  ) {
    const end = plain(this.device.now()) + longestTimeOfTheQuestions;
    for (;;) {
      const answer = await ask();
      if (isEnough(answer) || plain(this.device.now()) >= end) return answer;
      await this.device.wait(timeBetweenTwoQuestions);
    }
  }

  async makerOf(account: string, makers: Entry[]) {
    for (const { password } of makers) {
      const answer = await this.about(password);
      if (answer.kind === "no-answer") return answer satisfies MakerOfAnAccount;
      if (answer.kind === "taken" && answer.account === account)
        return { kind: "maker", value: password } satisfies MakerOfAnAccount;
    }
    return { kind: "none" } satisfies MakerOfAnAccount;
  }
}

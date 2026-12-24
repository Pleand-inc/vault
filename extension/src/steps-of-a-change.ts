import type {
  ActInAPage,
  AnswerOfAPage,
  FilledField,
} from "chrome-vault/src/act-in-a-page";
import { step as stepKind } from "chrome-vault/src/kinds-of-numbers";
import type { Moment, Step } from "chrome-vault/src/kinds-of-numbers";
import { isAtAHostOf } from "chrome-vault/src/recipes";
import type { Recipe, StepOfARecipe } from "chrome-vault/src/recipes";
import { plain } from "code-checks/values/kind";
import { milliseconds as lengthOfTime } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";

export const longestTimeOfAStep = 30_000;
export const longestTimeUntilAStepBegins = 10 * 60_000;
export const timeBetweenTwoLooks = 250;

export type AddressOfATab =
  | { kind: "closed" }
  | { kind: "loading" }
  | { kind: "shown"; address: string | null };

export interface ActWithALimit {
  hosts: string[];
  act: ActInAPage;
  milliseconds: Milliseconds;
}

export interface TabOfAChange {
  open: (address: string) => Promise<void>;
  shows: () => Promise<AddressOfATab>;
  acts: (asked: ActWithALimit) => Promise<AnswerOfAPage | null>;
  close: () => Promise<void>;
}

export interface ClockOfAChange {
  now: () => Moment;
  wait: (time: Milliseconds) => Promise<void>;
}

export type StandOfTheLogin = "as-found" | "another" | "not-readable";

export interface ValuesOfAChange {
  userName: string;
  presentPassword: string;
  newPassword: string;
}

export interface WhatTheStepsNeed extends ClockOfAChange {
  recipe: Recipe;
  values: ValuesOfAChange;
  since: Moment;
  tab: TabOfAChange;
  isOpen: () => Promise<boolean>;
  standOfTheLogin: () => Promise<StandOfTheLogin>;
}

export type EndOfTheSteps =
  | { kind: "taken" }
  | { kind: "failed"; step: Step }
  | { kind: "cut" }
  | { kind: "another-login" };

type OutcomeOfAStep = "done" | "waits" | "failed" | "cut" | "another-login";

const outcomeOf = (answer: AnswerOfAPage | null) =>
  answer === "not-kept"
    ? ("failed" satisfies OutcomeOfAStep)
    : (answer ?? ("waits" satisfies OutcomeOfAStep));

export class StepsOfAChange {
  private readonly by: WhatTheStepsNeed;
  private readonly filled = new Array<FilledField>();
  private endOfTheStep = 0;
  private wasSent = false;

  constructor(by: WhatTheStepsNeed) {
    this.by = by;
  }

  async run() {
    for (const [at, step] of this.by.recipe.steps.entries()) {
      const outcome = await this.outcomeOfThe(step);
      if (outcome === "done") continue;
      if (outcome === "another-login")
        return { kind: "another-login" } satisfies EndOfTheSteps;
      if (outcome === "cut" || this.wasSent)
        return { kind: "cut" } satisfies EndOfTheSteps;
      return {
        kind: "failed",
        step: stepKind.of(at + 1),
      } satisfies EndOfTheSteps;
    }
    return { kind: "taken" } satisfies EndOfTheSteps;
  }

  private async outcomeOfThe(step: StepOfARecipe) {
    const begins = plain(this.by.now());
    if (begins > plain(this.by.since) + longestTimeUntilAStepBegins)
      return "failed" satisfies OutcomeOfAStep;
    this.endOfTheStep = begins + longestTimeOfAStep;
    if ("open" in step) {
      if (!(await this.by.isOpen())) return "cut" satisfies OutcomeOfAStep;
      await this.by.tab.open(step.open);
    }
    while (this.isInTime()) {
      const outcome = await this.triedOnce(step);
      if (outcome !== "waits") return outcome;
      await this.by.wait(lengthOfTime.of(timeBetweenTwoLooks));
    }
    return "failed" satisfies OutcomeOfAStep;
  }

  private isInTime() {
    return plain(this.by.now()) < this.endOfTheStep;
  }

  private async triedOnce(step: StepOfARecipe) {
    if (!(await this.by.isOpen())) return "cut" satisfies OutcomeOfAStep;
    const shown = await this.by.tab.shows();
    if (shown.kind === "closed") return "cut" satisfies OutcomeOfAStep;
    if (shown.kind === "loading") return "waits" satisfies OutcomeOfAStep;
    if ("open" in step) return "done" satisfies OutcomeOfAStep;
    if (!isAtAHostOf(this.by.recipe, shown.address ?? ""))
      return "waits" satisfies OutcomeOfAStep;
    if ("fill" in step) return this.fills(step);
    if ("press" in step)
      return step.sendsNewPassword === true
        ? this.sends(step.press)
        : this.presses(step.press);
    return outcomeOf(
      await this.acts({
        kind: "look",
        thing: "waitFor" in step ? step.waitFor : step.expect,
      }),
    );
  }

  private acts(act: ActInAPage) {
    return this.by.tab.acts({
      hosts: this.by.recipe.hosts,
      act,
      milliseconds: lengthOfTime.of(
        Math.max(0, this.endOfTheStep - plain(this.by.now())),
      ),
    });
  }

  private async fills({
    fill,
    selector,
  }: Extract<StepOfARecipe, { fill: unknown }>) {
    const field = { selector, value: this.by.values[fill] };
    const outcome = outcomeOf(
      await this.acts({
        kind: "fill",
        field,
        isAPassword: fill !== "userName",
      }),
    );
    if (outcome === "done" && fill === "newPassword") this.filled.push(field);
    return outcome;
  }

  private async presses(selector: string) {
    const press = { kind: "press", selector } as const;
    const tried = outcomeOf(await this.acts({ ...press, isToClick: false }));
    if (tried !== "done") return tried;
    return outcomeOf(
      (await this.acts({ ...press, isToClick: true })) ?? "done",
    );
  }

  private async sends(selector: string) {
    const press = {
      kind: "press",
      selector,
      before: {
        isNotShown: this.expectedThing(),
        areStillFilled: this.filled,
      },
    } as const;
    const tried = outcomeOf(await this.acts({ ...press, isToClick: false }));
    if (tried !== "done") return tried;
    const login = await this.by.standOfTheLogin();
    if (login === "another") return "another-login" satisfies OutcomeOfAStep;
    if (login === "not-readable" || !this.isInTime())
      return "waits" satisfies OutcomeOfAStep;
    const outcome = outcomeOf(
      (await this.acts({ ...press, isToClick: true })) ?? "done",
    );
    this.wasSent = outcome === "done";
    return outcome;
  }

  private expectedThing() {
    const expected = this.by.recipe.steps.find((step) => "expect" in step);
    if (expected === undefined)
      throw new TypeError("a recipe without an expect was not built");
    return expected.expect;
  }
}

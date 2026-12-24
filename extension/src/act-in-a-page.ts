import type { ThingOfAPage } from "chrome-vault/src/recipes";

export interface FilledField {
  selector: string;
  value: string;
}

export interface BeforeItSends {
  isNotShown: ThingOfAPage;
  areStillFilled: FilledField[];
}

interface PressInAPage {
  kind: "press";
  selector: string;
  before?: BeforeItSends;
  isToClick: boolean;
}

export type ActInAPage =
  | { kind: "look"; thing: ThingOfAPage }
  | { kind: "fill"; field: FilledField; isAPassword: boolean }
  | PressInAPage;

export type AnswerOfAPage = "waits" | "done" | "not-kept";

export function actInAPage(hosts: string[], act: ActInAPage) {
  const isASafePage =
    location.protocol === "https:" ||
    ["localhost", "127.0.0.1"].includes(location.hostname);
  if (!isASafePage || !hosts.includes(location.host))
    return "waits" satisfies AnswerOfAPage;

  const page = {
    isShown(element: Element) {
      return (
        element.getClientRects().length > 0 &&
        getComputedStyle(element).visibility === "visible"
      );
    },
    shows(thing: ThingOfAPage) {
      return "selector" in thing
        ? [...document.querySelectorAll(thing.selector)].some((element) =>
            page.isShown(element),
          )
        : (document.querySelector("body")?.innerText ?? "").includes(
            thing.text,
          );
    },
    onlyOneOf(selector: string) {
      const [only, ...others] = document.querySelectorAll(selector);
      return others.length === 0 ? only : undefined;
    },
    toUse(selector: string) {
      const element = page.onlyOneOf(selector);
      return element instanceof HTMLElement &&
        page.isShown(element) &&
        !element.matches(":disabled")
        ? element
        : null;
    },
    holds({ selector, value }: FilledField) {
      const input = page.onlyOneOf(selector);
      return input instanceof HTMLInputElement && input.value === value;
    },
    fill(field: FilledField, types: string[]) {
      const input = page.toUse(field.selector);
      if (
        !(input instanceof HTMLInputElement) ||
        input.readOnly ||
        !types.includes(input.type)
      )
        return "waits" satisfies AnswerOfAPage;
      const valueProperty = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      );
      if (valueProperty?.set === undefined)
        throw new TypeError("HTMLInputElement.prototype.value has no setter");
      input.focus();
      valueProperty.set.call(input, field.value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return page.holds(field)
        ? ("done" satisfies AnswerOfAPage)
        : ("not-kept" satisfies AnswerOfAPage);
    },
    press({ selector, before, isToClick }: PressInAPage) {
      if (before?.areStillFilled.every((field) => page.holds(field)) === false)
        return "not-kept" satisfies AnswerOfAPage;
      const button = page.toUse(selector);
      if (button === null || (before && page.shows(before.isNotShown)))
        return "waits" satisfies AnswerOfAPage;
      if (isToClick) button.click();
      return "done" satisfies AnswerOfAPage;
    },
  };

  if (act.kind === "fill")
    return page.fill(
      act.field,
      act.isAPassword ? ["password"] : ["text", "email", "tel"],
    );
  if (act.kind === "press") return page.press(act);
  return page.shows(act.thing)
    ? ("done" satisfies AnswerOfAPage)
    : ("waits" satisfies AnswerOfAPage);
}

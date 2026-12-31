import type { PageAroundTheChangedSettings } from "chrome-vault/options/card-of-the-changed-settings";
import { h, toast } from "chrome-vault/src/ui";
import { askAgainAt, sitesNotAsked } from "chrome-vault/src/what-is-not-asked";

const askAgain = "다시 묻기";

export interface PageAroundTheSites extends Pick<
  PageAroundTheChangedSettings,
  "card" | "openingOfTheVault" | "whileAsking"
> {
  list: HTMLElement;
  buttonWithoutASite: HTMLButtonElement;
  readThePageAgain: () => Promise<void>;
  focusUnlessHeld: (element: HTMLElement) => void;
}

export class CardOfTheSitesNotAsked {
  private readonly page: PageAroundTheSites;

  constructor(page: PageAroundTheSites) {
    this.page = page;
  }

  async draw() {
    const isStillOpen = this.page.openingOfTheVault();
    const sites = await sitesNotAsked();
    this.show((await isStillOpen()) ? sites : []);
  }

  takeAway() {
    this.show([]);
  }

  private show(sites: string[]) {
    this.page.list.replaceChildren(...sites.map((site) => this.rowOf(site)));
    this.page.card.hidden = sites.length === 0;
  }

  private rowOf(site: string) {
    const button = h(
      "button",
      {
        class: "btn btn-sm",
        type: "button",
        "aria-label": `${site} ${askAgain}` as const,
        dataset: { site },
        onclick: () => void this.press(button, site),
      },
      askAgain,
    );
    return h(
      "li",
      { class: "device" },
      h("div", { class: "device-main" }, site),
      button,
    );
  }

  private async press(button: HTMLButtonElement, site: string) {
    await this.page.whileAsking(button, async () => {
      if (!(await askAgainAt(site))) {
        await this.page.readThePageAgain();
        return;
      }
      await this.draw();
      toast(`이제 ${site}에서 다시 물어요`);
    });
    this.focusBeside(site);
  }

  private focusBeside(site: string) {
    const buttons = [...this.page.list.querySelectorAll("button")];
    const next = buttons.find((each) => (each.dataset.site ?? "") >= site);
    this.page.focusUnlessHeld(
      next ?? buttons.at(-1) ?? this.page.buttonWithoutASite,
    );
  }
}

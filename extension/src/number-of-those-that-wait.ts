import { countOfApprovals } from "chrome-vault/src/kinds-of-numbers";
import type { CountOfApprovals } from "chrome-vault/src/kinds-of-numbers";

const noneWaits = new Array<string>();

type ShowHowManyWait = (count: CountOfApprovals) => Promise<void>;

export class NumberOfThoseThatWait {
  private readonly show: ShowHowManyWait;
  private begun = 0;
  private newest = 0;
  private waiting = noneWaits;

  constructor(show: ShowHowManyWait) {
    this.show = show;
  }

  readingBegins() {
    this.begun += 1;
    const reading = this.begun;
    return async (waiting: string[]) => {
      if (reading < this.newest) return;
      this.newest = reading;
      this.waiting = waiting;
      await this.show(countOfApprovals.of(waiting.length));
    };
  }

  async isOver(approval: string) {
    if (!this.waiting.includes(approval)) return;
    await this.readingBegins()(
      this.waiting.filter((each) => each !== approval),
    );
  }

  none() {
    return this.readingBegins()(noneWaits);
  }
}

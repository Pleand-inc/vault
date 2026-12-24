import { momentOfAPage } from "chrome-vault/src/kinds-of-numbers";
import type {
  MomentOfAPage,
  PixelRatio,
} from "chrome-vault/src/kinds-of-numbers";
import { plain } from "code-checks/values/kind";

const timeInSight = 500;
const timeBetweenReports = 100;
const smallestPart = 0.99;

const isWholeIn = (entry: IntersectionObserverEntry) =>
  entry.intersectionRatio === 1 && Reflect.get(entry, "isVisible") === true;

const now = () => momentOfAPage.of(performance.now());

export class SightOfTheQuestion {
  private wholeSince: MomentOfAPage | null = null;
  private pixelRatioOfThePage: PixelRatio | null = null;
  private readonly observer: IntersectionObserver;

  constructor(question: Element) {
    const options = {
      threshold: [1],
      trackVisibility: true,
      delay: timeBetweenReports,
    };
    this.observer = new IntersectionObserver(
      (reports) => this.take(reports),
      options,
    );
    this.observer.observe(question);
  }

  private take(reports: IntersectionObserverEntry[]) {
    const last = reports.at(-1);
    if (last === undefined) return;
    if (!isWholeIn(last)) this.wholeSince = null;
    else this.wholeSince ??= now();
  }

  takeThePixelRatio(pixelRatio: PixelRatio) {
    this.pixelRatioOfThePage = pixelRatio;
  }

  beginAnew() {
    if (this.wholeSince !== null) this.wholeSince = now();
  }

  isWhole() {
    this.take(this.observer.takeRecords());
    const isLarge =
      this.pixelRatioOfThePage !== null &&
      devicePixelRatio >= smallestPart * plain(this.pixelRatioOfThePage);
    return (
      isLarge &&
      this.wholeSince !== null &&
      performance.now() - plain(this.wholeSince) >= timeInSight
    );
  }
}

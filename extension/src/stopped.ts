export type ReasonToStop = "locked" | "away" | "not-recognized" | "file";

export class Stopped extends Error {
  readonly reason: ReasonToStop;

  constructor(reason: ReasonToStop) {
    super(reason);
    this.reason = reason;
  }
}

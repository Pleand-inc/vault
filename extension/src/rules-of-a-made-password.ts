import { lengthOfAPassword } from "chrome-vault/src/kinds-of-numbers";
import type { Recipe } from "chrome-vault/src/recipes";
import { plain } from "code-checks/values/kind";

export const rulesOfAMadePassword = {
  length: lengthOfAPassword.of(15),
  sets: ["lower", "upper", "digits"],
  symbols: "!@#$",
} satisfies Recipe["password"];

export function lengthThatFits(fields: Pick<HTMLInputElement, "maxLength">[]) {
  const limits = fields
    .map(({ maxLength }) => maxLength)
    .filter((limit) => limit >= 0);
  const length = Math.min(plain(rulesOfAMadePassword.length), ...limits);
  return lengthOfAPassword.is(length) ? length : null;
}

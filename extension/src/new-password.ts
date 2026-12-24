import { randomBytes } from "chrome-vault/src/crypto";
import {
  countOfBytes,
  countOfCharacters,
} from "chrome-vault/src/kinds-of-numbers";
import type { CountOfCharacters } from "chrome-vault/src/kinds-of-numbers";
import type { Recipe } from "chrome-vault/src/recipes";
import { plain } from "code-checks/values/kind";

const charactersOf = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
} satisfies Record<Recipe["password"]["sets"][number], string>;

const valuesOfAByte = 256;

const oneByte = countOfBytes.of(1);

function numberBelow(characters: CountOfCharacters) {
  const limit = plain(characters);
  const evenlySpread = valuesOfAByte - (valuesOfAByte % limit);
  for (;;) {
    const [value = 0] = randomBytes(oneByte);
    if (value < evenlySpread) return value % limit;
  }
}

const oneOf = (characters: string) =>
  characters.charAt(numberBelow(countOfCharacters.of(characters.length)));

function shuffled(characters: string[]) {
  const left = [...characters];
  return characters.flatMap(() =>
    left.splice(numberBelow(countOfCharacters.of(left.length)), 1),
  );
}

export function newPasswordFor({ length, sets, symbols }: Recipe["password"]) {
  const groups = [
    ...new Set(sets.map((set) => charactersOf[set])),
    ...(symbols === undefined ? [] : [symbols]),
  ];
  const all = groups.join("");
  return shuffled([
    ...groups.map(oneOf),
    ...Array.from({ length: plain(length) - groups.length }, () => oneOf(all)),
  ]).join("");
}

export const topLevelKeysOf = (jsonText: string) =>
  [...jsonText.matchAll(/^ {2}"([^"]+)":/gmu)]
    .map((match) => match[1] ?? "")
    .toSorted();

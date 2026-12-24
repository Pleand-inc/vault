import type { Entry } from "chrome-vault/src/vault";

export type StandOfAMove = "none" | "waits" | "went-through";

interface EndOfAMove {
  entry: Entry;
  goneAfterIt: string | null;
}

const identified = (entries: Entry[]) =>
  new Map(entries.map((entry) => [entry.id, entry]));

const targetOf = ({ movedTo }: Entry) =>
  typeof movedTo === "string" ? movedTo : null;

function endOf(entry: Entry, held: ReadonlyMap<string, Entry>) {
  const passed = new Set<Entry>();
  let end = entry;
  while (!passed.has(end)) {
    passed.add(end);
    const target = targetOf(end);
    const next = target === null ? undefined : held.get(target);
    if (next === undefined)
      return { entry: end, goneAfterIt: target } satisfies EndOfAMove;
    end = next;
  }
  return { entry: end, goneAfterIt: null } satisfies EndOfAMove;
}

export function standOfTheMoveOf(
  entry: Entry,
  entries: Entry[],
  taken: ReadonlySet<string>,
) {
  const end = endOf(entry, identified(entries));
  if (end.goneAfterIt !== null && taken.has(end.goneAfterIt))
    return "went-through" satisfies StandOfAMove;
  if (end.entry === entry) return "none" satisfies StandOfAMove;
  return taken.has(end.entry.id)
    ? ("went-through" satisfies StandOfAMove)
    : ("waits" satisfies StandOfAMove);
}

export function entriesInUse(entries: Entry[]) {
  const held = identified(entries);
  return entries.filter((entry) => endOf(entry, held).entry === entry);
}

export function entryAtTheEndOf(id: string, entries: Entry[]) {
  const held = identified(entries);
  const entry = held.get(id);
  return entry === undefined ? null : endOf(entry, held).entry;
}

export function withoutTheEntry(entries: Entry[], id: string) {
  const held = identified(entries);
  return entries.filter((entry) => endOf(entry, held).entry.id !== id);
}

export function withoutTheMove(entry: Entry) {
  const { movedTo: _, ...rest } = entry;
  return rest satisfies Entry;
}

function lastNameOf(name: string, renamed: ReadonlyMap<string, string>) {
  const passed = new Set<string>();
  let last = name;
  while (!passed.has(last)) {
    passed.add(last);
    last = renamed.get(last) ?? last;
  }
  return last;
}

export function movesPointedAnew(
  entries: Entry[],
  renamed: ReadonlyMap<string, string>,
) {
  return entries.map((entry) => {
    const target = targetOf(entry);
    if (target === null || !renamed.has(target)) return entry;
    return {
      ...entry,
      movedTo: lastNameOf(target, renamed),
    } satisfies Entry;
  });
}

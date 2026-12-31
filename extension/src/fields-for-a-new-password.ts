export type MarkOfAPassword = "new" | "present" | "none";

export function fieldsForTheNewAmong<Field>(
  fields: Field[],
  markOf: (field: Field) => MarkOfAPassword,
) {
  const others = fields.filter((field) => markOf(field) !== "present");
  const firstMarked = others.findIndex((field) => markOf(field) === "new");
  if (firstMarked >= 0) return others.slice(firstMarked);
  if (others.length < fields.length || others.length === 2) return others;
  return others.length === 3 ? others.slice(1) : [];
}

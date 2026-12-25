const isAnObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const isAList = (value: unknown): value is unknown[] => Array.isArray(value);

function valueAt(held: unknown, names: string[]) {
  let value = held;
  for (const name of names)
    value = isAnObject(value) ? Reflect.get(value, name) : undefined;
  return value;
}

export const valueIn = (json: string) => valueAt(JSON.parse(json), []);

export function textAt(held: unknown, ...names: string[]) {
  const value = valueAt(held, names);
  if (typeof value !== "string")
    throw new Error(`${names.join(".")} is no text`);
  return value;
}

export function numberAt(held: unknown, ...names: string[]) {
  const value = valueAt(held, names);
  if (typeof value !== "number")
    throw new Error(`${names.join(".")} is no number`);
  return value;
}

export const holdsTrueAt = (held: unknown, ...names: string[]) =>
  valueAt(held, names) === true;

export function listAt(held: unknown, ...names: string[]) {
  const value = valueAt(held, names);
  if (!isAList(value)) throw new Error(`${names.join(".")} is no list`);
  return value;
}

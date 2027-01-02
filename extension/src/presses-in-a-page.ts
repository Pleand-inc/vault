const smallestWidthOfAField = 40;
const smallestHeightOfAField = 16;
const leastOpacity = 0.9;

export function isInSight(el: HTMLElement) {
  const { width, height } = el.getBoundingClientRect();
  if (width < smallestWidthOfAField || height < smallestHeightOfAField)
    return false;
  const { visibility, display } = getComputedStyle(el);
  return visibility !== "hidden" && display !== "none";
}

const ownOpacity = (el: HTMLElement) =>
  Number(getComputedStyle(el).opacity || 1);

function isOpaque(host: HTMLElement) {
  let opacity = ownOpacity(host);
  for (let el = host.parentElement; el; el = el.parentElement)
    opacity *= ownOpacity(el);
  return opacity >= leastOpacity;
}

export const pressedByKeyboard = (event: MouseEvent) => event.detail === 0;

export function trustworthyClick(host: HTMLElement, event: MouseEvent) {
  if (!event.isTrusted || !isOpaque(host)) return false;
  if (pressedByKeyboard(event)) return true;
  const topmostAtClick = document.elementFromPoint(
    event.clientX,
    event.clientY,
  );
  return topmostAtClick === host;
}

export function keepTheFocusInThePage(event: MouseEvent) {
  event.preventDefault();
}

const pressesOfTheMouse = [
  "mousedown",
  "mouseup",
  "click",
  "dblclick",
] as const;

const returnKeys = ["Enter", "NumpadEnter"] as const;

const keysKeptUntilTheirRelease = new Set<string>();
let returnKeyThatIsDown: string | undefined;
let keepsTheCountedPresses = false;

export function keepFromThePage(event: Event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

export function keepTheRepeatsOfItsKey({ code }: KeyboardEvent) {
  keysKeptUntilTheirRelease.add(code);
}

export function keepTheRepeatsOfAReturnKeyPressedElsewhere() {
  for (const key of returnKeys) keysKeptUntilTheirRelease.add(key);
}

export function keepWhatFollowsThePress(event: MouseEvent) {
  if (!event.isTrusted) return;
  if (!pressedByKeyboard(event)) keepsTheCountedPresses = true;
  else if (returnKeyThatIsDown !== undefined)
    keysKeptUntilTheirRelease.add(returnKeyThatIsDown);
}

function hearAPress(event: MouseEvent) {
  if (!event.isTrusted || !keepsTheCountedPresses) return;
  if (event.detail > 1) keepFromThePage(event);
  else if (event.type === "mousedown") keepsTheCountedPresses = false;
}

function hearAKey(event: KeyboardEvent) {
  const { isTrusted, repeat, key, code } = event;
  if (!isTrusted) return;
  if (!repeat) {
    if (key === "Enter") returnKeyThatIsDown = code;
    keysKeptUntilTheirRelease.delete(code);
  } else if (keysKeptUntilTheirRelease.has(code)) keepFromThePage(event);
}

function hearARelease({ isTrusted, code }: KeyboardEvent) {
  if (!isTrusted) return;
  if (code === returnKeyThatIsDown) returnKeyThatIsDown = undefined;
  keysKeptUntilTheirRelease.delete(code);
}

export function hearThePressesFirst() {
  for (const press of pressesOfTheMouse)
    addEventListener(press, hearAPress, { capture: true });
  addEventListener("keydown", hearAKey, { capture: true });
  addEventListener("keyup", hearARelease, { capture: true });
}

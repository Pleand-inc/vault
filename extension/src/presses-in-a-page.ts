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

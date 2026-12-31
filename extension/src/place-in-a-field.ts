export const sizeOfTheIcon = 20;
const spaceBesideTheIcon = 8;
const lengthThatTheIconTakes = sizeOfTheIcon + spaceBesideTheIcon;
const betweenTwoLooks = 3;

const isOfTheExtension = ({ localName }: Element) =>
  localName.startsWith("vault-inline-");

const elementOfThePageAt = ({ x, y }: DOMPoint) =>
  document
    .elementsFromPoint(x, y)
    .find((element) => !isOfTheExtension(element));

export function placeOfTheIconIn(field: HTMLInputElement) {
  const { left, right, top, width, height } = field.getBoundingClientRect();
  const middle = left + width / 2;
  const halfway = top + height / 2;
  let end = right;
  let back = 1;
  while (back <= lengthThatTheIconTakes) {
    const point = new DOMPoint(end - back, halfway);
    const reached = elementOfThePageAt(point);
    const side =
      reached === undefined || reached.contains(field)
        ? middle
        : Math.min(reached.getBoundingClientRect().left, point.x);
    const standsInTheField = side > middle;
    end = standsInTheField ? side : end;
    back = standsInTheField ? 1 : back + betweenTwoLooks;
  }
  return {
    left: end - lengthThatTheIconTakes,
    top: halfway - sizeOfTheIcon / 2,
  };
}

const partsOf = (color: string) =>
  (color.match(/[\d.]+/gu) ?? []).slice(0, 3).map(Number);

function luminanceOf(color: string) {
  const [red = 0, green = 0, blue = 0] = partsOf(color).map((part) => {
    const share = part / 255;
    return share <= 0.040_45 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastOf(...colors: [string, string]) {
  const [dark = 0, light = 0] = colors
    .map(luminanceOf)
    .toSorted((one, other) => one - other);
  return (light + 0.05) / (dark + 0.05);
}

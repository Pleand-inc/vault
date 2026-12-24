import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

import { kindOf, plain } from "code-checks/values/kind";
import type { Kind } from "code-checks/values/kind";
import { place } from "code-checks/values/places";
import type { Place } from "code-checks/values/places";
import { count, upToOne } from "code-checks/values/sets";

const pixels = kindOf(["pixels"], count);

type Pixels = Kind<typeof pixels>;

const partOfTheWidth = kindOf(["partOfTheWidth"], upToOne);

type PartOfTheWidth = Kind<typeof partOfTheWidth>;

const BG = [79, 70, 229] as const;
const FG = [255, 255, 255] as const;

interface Point {
  x: PartOfTheWidth;
  y: PartOfTheWidth;
}

interface RoundRect {
  from: Point;
  to: Point;
  radius: PartOfTheWidth;
}

const ICON = {
  from: { x: partOfTheWidth.of(0), y: partOfTheWidth.of(0) },
  to: { x: partOfTheWidth.of(1), y: partOfTheWidth.of(1) },
  radius: partOfTheWidth.of(0.22),
} satisfies RoundRect;
const LOCK_BODY = {
  from: { x: partOfTheWidth.of(0.25), y: partOfTheWidth.of(0.45) },
  to: { x: partOfTheWidth.of(0.75), y: partOfTheWidth.of(0.82) },
  radius: partOfTheWidth.of(0.08),
} satisfies RoundRect;

const plainPoint = ({ x, y }: Point) => ({ x: plain(x), y: plain(y) });

const inRoundRect = (point: Point, rect: RoundRect) => {
  const { x, y } = plainPoint(point);
  const from = plainPoint(rect.from);
  const to = plainPoint(rect.to);
  const radius = plain(rect.radius);
  if (x < from.x || x > to.x || y < from.y || y > to.y) return false;
  const cx = Math.min(Math.max(x, from.x + radius), to.x - radius);
  const cy = Math.min(Math.max(y, from.y + radius), to.y - radius);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius * radius;
};

function colorAtUnitPoint(point: Point) {
  const { x, y } = plainPoint(point);
  if (!inRoundRect(point, ICON)) return null;
  const keyhole =
    (x - 0.5) ** 2 + (y - 0.6) ** 2 <= 0.055 ** 2 ||
    (x > 0.475 && x < 0.525 && y > 0.6 && y < 0.72);
  if (inRoundRect(point, LOCK_BODY)) return keyhole ? BG : FG;
  const d = Math.hypot(x - 0.5, y - 0.45);
  if (y < 0.47 && d <= 0.18 && d >= 0.11) return FG;
  return BG;
}

const SAMPLES_PER_AXIS = 4;

function renderRow(rowOfPixels: Place, width: Pixels) {
  const py = plain(rowOfPixels);
  const size = plain(width);
  const row = Buffer.alloc(1 + size * 4);
  for (let px = 0; px < size; px++) {
    let r = 0;
    let g = 0;
    let b = 0;
    let opaqueSamples = 0;
    for (let sy = 0; sy < SAMPLES_PER_AXIS; sy++) {
      for (let sx = 0; sx < SAMPLES_PER_AXIS; sx++) {
        const color = colorAtUnitPoint({
          x: partOfTheWidth.of((px + (sx + 0.5) / SAMPLES_PER_AXIS) / size),
          y: partOfTheWidth.of((py + (sy + 0.5) / SAMPLES_PER_AXIS) / size),
        });
        if (color) {
          r += color[0];
          g += color[1];
          b += color[2];
          opaqueSamples++;
        }
      }
    }
    const o = 1 + px * 4;
    if (opaqueSamples) {
      row[o] = r / opaqueSamples;
      row[o + 1] = g / opaqueSamples;
      row[o + 2] = b / opaqueSamples;
      row[o + 3] =
        (opaqueSamples / (SAMPLES_PER_AXIS * SAMPLES_PER_AXIS)) * 255;
    }
  }
  return row;
}

function render(size: Pixels) {
  const rows = Array.from({ length: plain(size) }, (_, py) =>
    renderRow(place.of(py), size),
  );
  return png(size, Buffer.concat(rows));
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf: Buffer) => {
  let c = 0xffffffff;
  for (const b of buf) c = (CRC[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
function png(size: Pixels, raw: Buffer) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(plain(size), 0);
  ihdr.writeUInt32BE(plain(size), 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const size of [16, 32, 48, 128]) {
  writeFileSync(
    new URL(`../icons/icon${size}.png`, import.meta.url),
    render(pixels.of(size)),
  );
}
console.log("icons/icon{16,32,48,128}.png 생성");

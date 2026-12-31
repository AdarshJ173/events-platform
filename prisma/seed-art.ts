import sharp from "sharp";
import type { EventTypeValue } from "../src/lib/validation";

/** Draws simple poster graphics, so sample events have real image files. */

const PALETTES = [
  ["#12120f", "#ffd02b", "#f4f4ef", "#d8242f"],
  ["#1c4e8a", "#f4f4ef", "#ffd02b", "#12120f"],
  ["#d8242f", "#f4f4ef", "#12120f", "#ffb3a7"],
  ["#0f5f4c", "#f4f4ef", "#ffd02b", "#12120f"],
  ["#e9e7dd", "#12120f", "#1c4e8a", "#d8242f"],
];

/** Small seeded generator, so the same event always gets the same picture. */
function randomFrom(seed: number) {
  let state = seed * 2654435761;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tiles(w: number, h: number, colors: string[], random: () => number) {
  const size = h / 4;
  let out = "";
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x * size < w; x++) {
      const color = colors[1 + Math.floor(random() * 3)];
      const turn = Math.floor(random() * 4) * 90;
      const shape = [
        `<path d="M0 0H${size}A${size} ${size} 0 0 1 0 ${size}Z"/>`,
        `<path d="M0 0H${size}L0 ${size}Z"/>`,
        `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 3.2}"/>`,
        "",
      ][Math.floor(random() * 4)];
      out += `<g fill="${color}" transform="translate(${x * size} ${y * size}) rotate(${turn} ${size / 2} ${size / 2})">${shape}</g>`;
    }
  }
  return out;
}

function signal(w: number, h: number, colors: string[], random: () => number) {
  const cx = w * (0.15 + random() * 0.7);
  const cy = random() > 0.5 ? h : 0;
  let out = "";
  for (let i = 9; i > 0; i--) {
    out += `<circle cx="${cx}" cy="${cy}" r="${(i * h) / 7}" fill="${colors[i % 2 === 0 ? 0 : 1 + (Math.floor(i / 2) % 3)]}"/>`;
  }
  return out;
}

function steps(w: number, h: number, colors: string[], random: () => number) {
  const count = 9;
  let out = "";
  for (let i = 0; i < count; i++) {
    const height = h * (0.14 + (0.76 * i) / count + random() * 0.08);
    out += `<rect x="${(i * w) / count}" y="${h - height}" width="${w / count + 1}" height="${height}" fill="${colors[1 + (i % 3)]}"/>`;
  }
  return out;
}

const DRAW = { workshop: tiles, webinar: signal, bootcamp: steps };

export function drawArt(
  type: EventTypeValue,
  seed: number,
  w: number,
  h: number,
): Promise<Buffer> {
  const colors = PALETTES[seed % PALETTES.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${colors[0]}"/>${DRAW[type](w, h, colors, randomFrom(seed + 1))}</svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer();
}

#!/usr/bin/env node
// Draws the simple "P" app icons into public/icons/ with no image libraries:
// a cream tile with a blue "P" (consonants are always blue in Parole).
// Run with `pnpm --filter child icons`; the PNGs are committed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const out = join(import.meta.dirname, '..', 'public', 'icons');
const CREAM = [0xff, 0xf8, 0xe7];
const BLUE = [0x1c, 0x64, 0xc8];

/** Colour of pixel (x, y) in unit coordinates (0..1), given the glyph scale. */
function pixel(x, y, scale, rounded) {
  // Rounded tile for "any" icons; full bleed for maskable.
  if (rounded) {
    const r = 0.18;
    const cx = Math.min(Math.max(x, r), 1 - r);
    const cy = Math.min(Math.max(y, r), 1 - r);
    if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) return null;
  }
  // Map into glyph space centred on the tile.
  const gx = (x - 0.5) / scale + 0.5;
  const gy = (y - 0.5) / scale + 0.5;
  const stroke = 0.14;
  const left = 0.26;
  if (gx >= left && gx <= left + stroke && gy >= 0.12 && gy <= 0.88) return BLUE;
  // Bowl: a ring centred at (0.5, 0.33) cut to the right of the stem.
  const bx = gx - 0.5;
  const by = gy - 0.33;
  const d = Math.sqrt((bx / 1.2) ** 2 + by ** 2);
  if (gx > left + stroke / 2 && d <= 0.21 && d >= 0.21 - stroke * 0.8) return BLUE;
  return CREAM;
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size, scale, rounded) {
  const SS = 4; // supersampling for smooth edges
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = pixel(
            (x + (sx + 0.5) / SS) / size,
            (y + (sy + 0.5) / SS) / size,
            scale,
            rounded,
          );
          if (!c) continue;
          r += c[0];
          g += c[1];
          b += c[2];
          a += 255;
        }
      }
      const n = SS * SS;
      const covered = a / 255 || 1;
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = Math.round(r / covered);
      raw[o + 1] = Math.round(g / covered);
      raw[o + 2] = Math.round(b / covered);
      raw[o + 3] = Math.round(a / n);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'icon-192.png'), png(192, 0.9, true));
writeFileSync(join(out, 'icon-512.png'), png(512, 0.9, true));
// Maskable: keep the glyph inside the central 80 % safe zone.
writeFileSync(join(out, 'icon-maskable-512.png'), png(512, 0.65, false));
console.log(`Icons written to ${out}`);

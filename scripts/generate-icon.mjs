// Generates the app icon as flat, pre-rasterized geometry (no image-library
// dependency — just zlib + hand-rolled PNG/ICO encoding). Concept:
// "Striking Wyrm" — a coiled serpent-dragon caught mid strike, head thrust
// forward with jaws open and interlocking fangs, swept horns, a saw-tooth
// dorsal spine, and a tail that coils into a spade-shaped barb. A nod to
// Kali Linux's dragon (the forward lean, the coil, all sharp angles) without
// copying its artwork. Matches the in-app sidebar mark exactly (IconLogo in
// src/renderer/src/components/icons.tsx); the polygon and eye coordinates
// below are identical to that component's, in the same 24-unit viewBox.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const BG = [0x12, 0x12, 0x14]; // --bg-0
const FILL = [0xf4, 0xf4, 0xf5]; // --text-0
const EYE = [0xef, 0x44, 0x44]; // --danger

// Same polygon as IconLogo's <polygon points="...">, in 24x24 viewBox units.
const DRAGON_BODY = [
  [23.8, 7.2], [21.8, 5.2], [19.6, 4.9], [18.6, 2.8], [16.8, 4.3], [9, 0.5], [14.8, 5.2],
  [7.6, 4], [13, 6.7], [8.8, 7.6], [11.4, 9.1], [6.8, 10.6], [9.6, 11.9], [5.2, 13.6],
  [7.8, 14.9], [3.2, 17.6], [6, 18.3], [5.2, 21.2], [8.5, 23.3], [15, 23.2], [17.6, 22.3],
  [18.6, 23.9], [23.9, 20.4], [18.4, 17], [18.1, 19.6], [13.5, 19.4], [11, 18.5], [10.5, 16.5],
  [12, 14.5], [15, 13.6], [18, 14.8], [22.5, 14.2], [21.8, 11.6], [21, 13], [19.9, 11.8],
  [19.3, 13], [15.8, 9.8], [17.8, 8.6], [18.5, 10.6], [19.3, 8.3], [20.8, 10.2], [21.4, 7.9],
];
const DRAGON_EYE = [
  [17.6, 5.9],
  [20.6, 7.1],
  [18.4, 7.3],
];

function squircleAlpha(nx, ny, exp = 4.5) {
  // Superellipse: |x|^n + |y|^n <= 1. Returns 1 inside, 0 outside, with a
  // thin antialiased edge band for a less jagged silhouette.
  const d = Math.pow(Math.abs(nx), exp) + Math.pow(Math.abs(ny), exp);
  const edge = 0.08;
  if (d <= 1 - edge) return 1;
  if (d >= 1 + edge) return 0;
  return (1 + edge - d) / (2 * edge);
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function renderIcon(size) {
  const data = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.46; // squircle half-extent
  const u = size / 24; // 1 viewBox unit, in pixels
  // Center the 24x24 glyph's own bounding box inside the squircle rather
  // than the raw viewBox coordinates (the glyph fills nearly the whole
  // viewBox already, so this is close to (12,12) but not exact).
  const glyphCx = 12.1;
  const glyphCy = 12.1;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - cx) / R;
      const ny = (y + 0.5 - cy) / R;
      const bgA = squircleAlpha(nx, ny);

      let r = BG[0], g = BG[1], b = BG[2];

      if (bgA > 0) {
        // 4x4 supersampling so the thin fangs/spikes/horns don't vanish or
        // alias badly, especially at 16-32px icon sizes.
        let bodyHits = 0;
        let eyeHits = 0;
        const N = 4;
        for (let sy = 0; sy < N; sy++) {
          for (let sx = 0; sx < N; sx++) {
            const px = (x + (sx + 0.5) / N - cx) / u + glyphCx;
            const py = (y + (sy + 0.5) / N - cy) / u + glyphCy;
            if (pointInPolygon(px, py, DRAGON_EYE)) eyeHits++;
            else if (pointInPolygon(px, py, DRAGON_BODY)) bodyHits++;
          }
        }
        const total = N * N;
        const eyeFrac = eyeHits / total;
        const bodyFrac = bodyHits / total;
        r = BG[0] + (FILL[0] - BG[0]) * bodyFrac + (EYE[0] - BG[0]) * eyeFrac;
        g = BG[1] + (FILL[1] - BG[1]) * bodyFrac + (EYE[1] - BG[1]) * eyeFrac;
        b = BG[2] + (FILL[2] - BG[2]) * bodyFrac + (EYE[2] - BG[2]) * eyeFrac;
      }

      const i = (y * size + x) * 4;
      data[i] = Math.round(r);
      data[i + 1] = Math.round(g);
      data[i + 2] = Math.round(b);
      data[i + 3] = Math.round(bgA * 255);
    }
  }
  return data; // RGBA8
}

function crc32(buf) {
  let c;
  const table = crc32.table || (crc32.table = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })());
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(rgba, size) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  // Raw scanlines, each prefixed with filter byte 0 (none).
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const idat = deflateSync(raw);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

function encodeICO(pngsBySize) {
  const sizes = Object.keys(pngsBySize).map(Number).sort((a, b) => a - b);
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(sizes.length, 4);

  const entries = [];
  const images = [];
  let offset = 6 + 16 * sizes.length;
  for (const s of sizes) {
    const png = pngsBySize[s];
    const entry = Buffer.alloc(16);
    entry[0] = s >= 256 ? 0 : s; // width (0 = 256)
    entry[1] = s >= 256 ? 0 : s; // height
    entry[2] = 0; // palette
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    entries.push(entry);
    images.push(png);
  }
  return Buffer.concat([header, ...entries, ...images]);
}

const outDir = process.argv[2] || "build";
import { mkdirSync } from "node:fs";
mkdirSync(outDir, { recursive: true });

const pngSizes = [16, 32, 48, 64, 128, 256, 512, 1024];
const pngs = {};
for (const s of pngSizes) pngs[s] = encodePNG(renderIcon(s), s);

writeFileSync(`${outDir}/icon.png`, pngs[512]);
writeFileSync(`${outDir}/icon-1024.png`, pngs[1024]);
writeFileSync(`${outDir}/icon.ico`, encodeICO({ 16: pngs[16], 32: pngs[32], 48: pngs[48], 64: pngs[64], 128: pngs[128], 256: pngs[256] }));
console.log(`Wrote icon.png, icon-1024.png and icon.ico to ${outDir}/`);

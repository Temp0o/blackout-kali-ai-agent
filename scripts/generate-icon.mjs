// Generates the app icon as flat, pre-rasterized geometry (no image-library
// dependency — just zlib + hand-rolled PNG/ICO encoding). Concept: an
// aggressive low-poly dragon head in profile — jagged dorsal spine, a long
// sharp horn, a deep brow, a single hanging fang — a nod to Kali Linux's
// dragon without copying its artwork, built from flat angular facets to
// match the app's geometric visual language. Matches the in-app sidebar
// mark exactly (IconLogo in src/renderer/src/components/icons.tsx); the
// polygon and eye coordinates below are identical to that component's, in
// the same 24-unit viewBox.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const BG = [0x12, 0x12, 0x14]; // --bg-0
const FILL = [0xf4, 0xf4, 0xf5]; // --text-0
const EYE = [0xef, 0x44, 0x44]; // --danger

// Same polygon as IconLogo's <polygon points="...">, in 24x24 viewBox units.
const DRAGON_HEAD = [
  [2, 17],
  [0.3, 13],
  [3.5, 11.5],
  [2, 8],
  [5.5, 7],
  [7, 3.5],
  [9.5, 0.3],
  [12.5, 7],
  [15, 5],
  [19, 6.8],
  [23, 10],
  [19.5, 12],
  [21, 16],
  [18, 13.5],
  [16.5, 16.5],
  [12, 18.5],
  [6, 21],
];
const EYE_POS = { cx: 13.8, cy: 8.3, r: 1 };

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
  // Center the 24x24 glyph's own bounding box (it isn't centered on (12,12))
  // inside the squircle rather than the raw viewBox coordinates.
  const glyphCx = 11.65;
  const glyphCy = 10.65;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - cx) / R;
      const ny = (y + 0.5 - cy) / R;
      const bgA = squircleAlpha(nx, ny);

      let r = BG[0], g = BG[1], b = BG[2], a = bgA;

      if (bgA > 0) {
        const px = (x + 0.5 - cx) / u + glyphCx;
        const py = (y + 0.5 - cy) / u + glyphCy;
        if (pointInPolygon(px, py, DRAGON_HEAD)) {
          r = FILL[0];
          g = FILL[1];
          b = FILL[2];
        }
        const edx = px - EYE_POS.cx;
        const edy = py - EYE_POS.cy;
        if (Math.sqrt(edx * edx + edy * edy) <= EYE_POS.r) {
          r = EYE[0];
          g = EYE[1];
          b = EYE[2];
        }
      }

      const i = (y * size + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = Math.round(a * 255);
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

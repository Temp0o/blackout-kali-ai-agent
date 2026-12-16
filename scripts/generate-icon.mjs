// Generates the app icon as flat, pre-rasterized geometry (no image-library
// dependency — just zlib + hand-rolled PNG/ICO encoding). Concept: a dark
// squircle, a broken ring (an "eclipse" — the blackout mark, and also reads
// as a radar/scan sweep with a gap), and an off-center accent dot standing
// in for a located target. Matches the in-app sidebar mark's geometry.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const BG = [0x12, 0x12, 0x14]; // --bg-0
const RING = [0x5b, 0x8d, 0xf0]; // --accent
const DOT = [0x5b, 0x8d, 0xf0];

function squircleAlpha(nx, ny, exp = 4.5) {
  // Superellipse: |x|^n + |y|^n <= 1. Returns 1 inside, 0 outside, with a
  // thin antialiased edge band for a less jagged silhouette.
  const d = Math.pow(Math.abs(nx), exp) + Math.pow(Math.abs(ny), exp);
  const edge = 0.08;
  if (d <= 1 - edge) return 1;
  if (d >= 1 + edge) return 0;
  return (1 + edge - d) / (2 * edge);
}

function renderIcon(size) {
  const data = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.46; // squircle half-extent
  const ringOuter = size * 0.335;
  const ringInner = size * 0.335 - size * 0.072;
  const dotR = size * 0.075;
  const dotCx = cx + size * 0.145;
  const dotCy = cy + size * 0.145;
  // The ring has a gap (an arc opening), swept from -40deg to +40deg (in
  // standard screen coords, 0 = +x axis, clockwise).
  const gapStartDeg = -42;
  const gapEndDeg = 42;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - cx) / R;
      const ny = (y + 0.5 - cy) / R;
      const bgA = squircleAlpha(nx, ny);

      let r = BG[0], g = BG[1], b = BG[2], a = bgA;

      if (bgA > 0) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= ringOuter && dist >= ringInner) {
          let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          const inGap = angle >= gapStartDeg && angle <= gapEndDeg;
          if (!inGap) {
            r = RING[0];
            g = RING[1];
            b = RING[2];
          }
        }
        const ddx = x + 0.5 - dotCx;
        const ddy = y + 0.5 - dotCy;
        if (Math.sqrt(ddx * ddx + ddy * ddy) <= dotR) {
          r = DOT[0];
          g = DOT[1];
          b = DOT[2];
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

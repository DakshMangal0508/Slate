/**
 * Zero-dependency supersampled SDF renderer for Slate's "Stepped Terraces" brand icon.
 * Generates:
 *   - src-tauri/icons/32x32.png
 *   - src-tauri/icons/128x128.png
 *   - src-tauri/icons/128x128@2x.png (256x256)
 *   - src-tauri/icons/icon.png (512x512)
 *   - src-tauri/icons/icon.ico (multi-size 16/32/48/64/128/256 PNG-in-ICO)
 *   - src-tauri/icons/tray-icon.png (32x32 monochrome transparent)
 *   - public/apple-touch-icon.png (180x180)
 *   - public/icon-512.png (512x512)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const TAURI_ICONS = path.join(ROOT, 'src-tauri', 'icons');
const PUBLIC_DIR = path.join(ROOT, 'public');

fs.mkdirSync(TAURI_ICONS, { recursive: true });
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

// CRC32 table for valid PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeIco(pngEntries) {
  const count = pngEntries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(count, 4);
  let offset = 6 + count * 16;
  const dir = [];
  for (const entry of pngEntries) {
    const d = Buffer.alloc(16);
    d[0] = entry.size >= 256 ? 0 : entry.size;
    d[1] = entry.size >= 256 ? 0 : entry.size;
    d[2] = 0;
    d[3] = 0;
    d.writeUInt16LE(1, 4); // planes
    d.writeUInt16LE(32, 6); // bpp
    d.writeUInt32LE(entry.png.length, 8);
    d.writeUInt32LE(offset, 12);
    dir.push(d);
    offset += entry.png.length;
  }
  return Buffer.concat([header, ...dir, ...pngEntries.map((e) => e.png)]);
}

// Signed distance functions in 64x64 viewBox space
function sdRoundRect(px, py, x, y, w, h, r) {
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const hx = w * 0.5 - r;
  const hy = h * 0.5 - r;
  const dx = Math.abs(px - cx) - hx;
  const dy = Math.abs(py - cy) - hy;
  const out = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return out + inside - r;
}
function sdCircle(px, py, cx, cy, r) {
  return Math.hypot(px - cx, py - cy) - r;
}

function mix(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}
function blendOver(dst, srcR, srcG, srcB, srcA) {
  const a = Math.max(0, Math.min(1, srcA));
  const outA = a + dst.a * (1 - a);
  if (outA <= 0) return;
  dst.r = (srcR * a + dst.r * dst.a * (1 - a)) / outA;
  dst.g = (srcG * a + dst.g * dst.a * (1 - a)) / outA;
  dst.b = (srcB * a + dst.b * dst.a * (1 - a)) / outA;
  dst.a = outA;
}

function renderIcon(size, { monochrome = false, transparentTile = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = (64 / size) * 0.75; // smooth edge width in 64-space

  const cov = (sd) => Math.max(0, Math.min(1, 0.5 - sd / aa));

  for (let pyIdx = 0; pyIdx < size; pyIdx++) {
    for (let pxIdx = 0; pxIdx < size; pxIdx++) {
      const px = ((pxIdx + 0.5) / size) * 64;
      const py = ((pyIdx + 0.5) / size) * 64;

      const dst = { r: 0, g: 0, b: 0, a: 0 };

      if (!transparentTile) {
        // Rounded squircle tile background (#1E293B -> #0F172A diagonal gradient)
        const dTile = sdRoundRect(px, py, 0, 0, 64, 64, 15.5);
        const aTile = cov(dTile);
        if (aTile > 0) {
          const g = (px + py) / 128;
          let br = mix(30, 15, g);
          let bg = mix(41, 23, g);
          let bb = mix(59, 42, g);
          // Subtle top-left mint ambient glow
          const glow = Math.max(0, 1 - Math.hypot(px - 18, py - 14) / 42);
          br = mix(br, 52, glow * 0.09);
          bg = mix(bg, 211, glow * 0.09);
          bb = mix(bb, 153, glow * 0.09);
          blendOver(dst, br, bg, bb, aTile);

          // Crisp inner rim highlight along top edge
          const rimAlpha = Math.max(0, 1 - Math.abs(dTile + 0.7) / 0.85) * Math.max(0, 1 - py / 44) * 0.22;
          blendOver(dst, 255, 255, 255, rimAlpha * aTile);
        }
      }

      // Stepped Terraces mark in 64x64 space (slightly inset when on tile)
      const scale = transparentTile ? 1.0 : 0.78;
      const mx = (px - 32) / scale + 32;
      const my = (py - 32) / scale + 32;

      const gradT = Math.max(0, Math.min(1, (mx - 10) / 44));
      const acR = mix(52, 56, gradT);   // #34D399 -> #38BDF8
      const acG = mix(211, 189, gradT);
      const acB = mix(153, 248, gradT);

      // Bottom terrace
      const aBot = cov(sdRoundRect(mx, my, 10, 39, 44, 13, 4));
      if (aBot > 0) {
        if (monochrome) blendOver(dst, 255, 255, 255, aBot * 0.36);
        else blendOver(dst, 248, 250, 252, aBot * 0.28);
      }

      // Middle terrace
      const aMid = cov(sdRoundRect(mx, my, 10, 25.5, 31, 13, 4));
      if (aMid > 0) {
        if (monochrome) blendOver(dst, 255, 255, 255, aMid * 0.72);
        else blendOver(dst, 248, 250, 252, aMid * 0.80);
      }

      // Top terrace
      const aTop = cov(sdRoundRect(mx, my, 10, 12, 18, 13, 4));
      if (aTop > 0) {
        if (monochrome) blendOver(dst, 255, 255, 255, aTop);
        else blendOver(dst, acR, acG, acB, aTop);
      }

      // Focal sun/focus dot
      const aDot = cov(sdCircle(mx, my, 48, 18.5, 5.5));
      if (aDot > 0) {
        if (monochrome) blendOver(dst, 255, 255, 255, aDot);
        else blendOver(dst, acR, acG, acB, aDot);
      }

      const i = (pyIdx * size + pxIdx) * 4;
      rgba[i] = Math.round(dst.r);
      rgba[i + 1] = Math.round(dst.g);
      rgba[i + 2] = Math.round(dst.b);
      rgba[i + 3] = Math.round(dst.a * 255);
    }
  }

  return encodePng(size, size, rgba);
}

const p32 = renderIcon(32);
const p128 = renderIcon(128);
const p256 = renderIcon(256);
const p512 = renderIcon(512);
const p180 = renderIcon(180);
const tray32 = renderIcon(32, { monochrome: true, transparentTile: true });

fs.writeFileSync(path.join(TAURI_ICONS, '32x32.png'), p32);
fs.writeFileSync(path.join(TAURI_ICONS, '128x128.png'), p128);
fs.writeFileSync(path.join(TAURI_ICONS, '128x128@2x.png'), p256);
fs.writeFileSync(path.join(TAURI_ICONS, 'icon.png'), p512);
fs.writeFileSync(path.join(TAURI_ICONS, 'tray-icon.png'), tray32);

const ico = encodeIco([
  { size: 16, png: renderIcon(16) },
  { size: 32, png: p32 },
  { size: 48, png: renderIcon(48) },
  { size: 64, png: renderIcon(64) },
  { size: 128, png: p128 },
  { size: 256, png: p256 },
]);
fs.writeFileSync(path.join(TAURI_ICONS, 'icon.ico'), ico);

fs.writeFileSync(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), p180);
fs.writeFileSync(path.join(PUBLIC_DIR, 'icon-512.png'), p512);

console.log('Generated Slate Stepped Terraces icon suite successfully!');

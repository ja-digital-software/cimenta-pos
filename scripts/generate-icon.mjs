import fs from "fs";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const buildDir = path.join(rootDir, "build");

if (!fs.existsSync(buildDir)) {
  fs.mkdirSync(buildDir, { recursive: true });
}

// CRC32 para chunks PNG
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // Filter type 0
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

// Distancia con signo para rectángulo redondeado en coordenadas normalizadas (0..192)
function sdRoundBox(px, py, cx, cy, halfW, halfH, r) {
  const qx = Math.abs(px - cx) - halfW + r;
  const qy = Math.abs(py - cy) - halfH + r;
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inDist = Math.min(Math.max(qx, qy), 0);
  return outDist + inDist - r;
}

function blendPixel(r1, g1, b1, a1, r2, g2, b2, a2) {
  const af = a2 / 255;
  const ab = a1 / 255;
  const outA = af + ab * (1 - af);
  if (outA <= 0) return [0, 0, 0, 0];
  return [
    Math.round((r2 * af + r1 * ab * (1 - af)) / outA),
    Math.round((g2 * af + g1 * ab * (1 - af)) / outA),
    Math.round((b2 * af + b1 * ab * (1 - af)) / outA),
    Math.round(outA * 255),
  ];
}

// Renderizar el isotipo oficial de Cimenta (public/icon-192.svg) con supermuestreo 4x4
function renderCimentaIconRgba(size) {
  const buf = Buffer.alloc(size * size * 4);
  const sub = 4;
  const samples = sub * sub;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;

      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const u = ((x + (sx + 0.5) / sub) / size) * 192;
          const v = ((y + (sy + 0.5) / sub) / size) * 192;

          let r = 0,
            g = 0,
            b = 0,
            a = 0;

          // 1. Fondo tarjeta oscura redondeada (#0F172A, borde sutil esmeralda #10B981)
          const dBg = sdRoundBox(u, v, 96, 96, 88, 88, 36);
          if (dBg <= 0) {
            if (dBg >= -5) {
              // Borde esmeralda elegante
              [r, g, b, a] = [16, 185, 129, 255];
            } else {
              // Gradiente sutil de azul pizarra oscuro
              const t = (u + v) / 384;
              r = Math.round(15 + t * 12);
              g = Math.round(23 + t * 14);
              b = Math.round(42 + t * 18);
              a = 255;
            }
          }

          // 2. Letra C estructural verde esmeralda (#10B981)
          const dCOuter = sdRoundBox(u, v, 97, 96, 53, 58, 12);
          const dCCutout = sdRoundBox(u, v, 117, 96, 39, 24, 2);
          if (dCOuter <= 0 && dCCutout > 0) {
            [r, g, b, a] = blendPixel(r, g, b, a, 16, 185, 129, 255);
          }

          // 3. Bloque de construcción ámbar (#F59E0B) en el interior de la C
          const dAmber = sdRoundBox(u, v, 121, 96, 29, 14, 6);
          if (dAmber <= 0) {
            [r, g, b, a] = blendPixel(r, g, b, a, 245, 158, 11, 255);
          }

          accR += r;
          accG += g;
          accB += b;
          accA += a;
        }
      }

      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(accR / samples);
      buf[idx + 1] = Math.round(accG / samples);
      buf[idx + 2] = Math.round(accB / samples);
      buf[idx + 3] = Math.round(accA / samples);
    }
  }

  return buf;
}

// Empaquetar múltiples tamaños PNG dentro de un archivo .ico compatible con Windows / NSIS / electron-builder
function buildIcoFromPngs(entries) {
  const count = entries.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  let offset = headerSize + count * dirEntrySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirBuffers = [];
  const dataBuffers = [];

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(dirEntrySize);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0; // color palette
    dir[3] = 0; // reserved
    dir.writeUInt16LE(1, 4); // planes
    dir.writeUInt16LE(32, 6); // bpp
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);

    dirBuffers.push(dir);
    dataBuffers.push(png);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirBuffers, ...dataBuffers]);
}

console.log("[Cimenta Icon] Generando iconos oficiales build/icon.png y build/icon.ico...");

const sizes = [16, 24, 32, 48, 64, 128, 256];
const icoEntries = sizes.map((size) => {
  const rgba = renderCimentaIconRgba(size);
  return { size, png: encodePng(size, size, rgba) };
});

// PNG 512x512 para electron-builder / Linux / web
const rgba512 = renderCimentaIconRgba(512);
const png512 = encodePng(512, 512, rgba512);
fs.writeFileSync(path.join(buildDir, "icon.png"), png512);

// ICO multi-resolución para Windows EXE, NSIS y accesos directos
const icoBuf = buildIcoFromPngs(icoEntries);
fs.writeFileSync(path.join(buildDir, "icon.ico"), icoBuf);

console.log(
  `[Cimenta Icon] Listo: build/icon.png (${png512.length} bytes) y build/icon.ico (${icoBuf.length} bytes).`
);

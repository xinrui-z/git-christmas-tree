// A tiny PNG writer: enough for flat pixel art with a transparent background.
import { crc32, deflateSync } from 'node:zlib';

const chunk = (type, body) => {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length); out.write(type, 4, 'latin1'); body.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
  return out;
};
/** `pixels` holds '#rrggbb' or null, row by row. Each one becomes a `scale` × `scale` square. */
export function png(pixels, width, scale = 1) {
  const height = pixels.length / width, w = width * scale, h = height * scale, raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = pixels[Math.floor(y / scale) * width + Math.floor(x / scale)];
    if (c) raw.writeUInt32BE(((parseInt(c.slice(1), 16) << 8) | 255) >>> 0, y * (w * 4 + 1) + 1 + x * 4);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/**
 * Renders the SpotiTube app icon (build/icon.png, 1024×1024) with no image
 * dependencies: a line drawing of a record with a play glyph for its label, in a
 * green→red gradient over a dark disc, the same mark as the logo in the title bar.
 * Outside the record the image is transparent, so there is no square tile. electron-builder derives the Windows .ico and macOS .icns from it, and
 * the window uses it for its taskbar icon. Also draws the tray icon at each size
 * the tray asks for (build/tray-<size>.png), pixel for pixel and with bolder lines
 * than a scaled-down icon would have, so it stays crisp at 16 px.
 *
 *   node scripts/generate-icon.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Every shape below is laid out on a 1024 px canvas; smaller images sample the same canvas.
const SIZE = 1024
const SUPERSAMPLE = 3
const BUILD = resolve(dirname(fileURLToPath(import.meta.url)), '../build')

const GREEN = [29, 185, 84]
const RED = [255, 0, 0]
const DISC_CENTER = [32, 32, 38]
const DISC_EDGE = [18, 18, 22] // --color-surface

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

function insideTriangle(x, y, [ax, ay], [bx, by], [cx, cy]) {
  const sign = (px, py, qx, qy, rx, ry) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry)
  const d1 = sign(x, y, ax, ay, bx, by)
  const d2 = sign(x, y, bx, by, cx, cy)
  const d3 = sign(x, y, cx, cy, ax, ay)
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))
}

/** Distance from (px, py) to the segment a–b. */
function segmentDistance(px, py, [ax, ay], [bx, by]) {
  const vx = bx - ax
  const vy = by - ay
  const t = Math.min(1, Math.max(0, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)))
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t))
}

/** Distance from (px, py) to an arc of radius r around (cx, cy) from angle a0 to a1 (radians, a0 < a1). */
function arcDistance(px, py, cx, cy, r, a0, a1) {
  const angle = Math.atan2(py - cy, px - cx)
  const wrapped = angle < a0 ? angle + 2 * Math.PI : angle
  if (wrapped >= a0 && wrapped <= a1) return Math.abs(Math.hypot(px - cx, py - cy) - r)
  const end = (a) => Math.hypot(px - (cx + r * Math.cos(a)), py - (cy + r * Math.sin(a)))
  return Math.min(end(a0), end(a1))
}

/**
 * Colour (RGBA, 0–255) of a single sub-pixel sample on the 1024 canvas. `stroke` is half the
 * line width in the drawing's own units (a 340 px record); `scale` blows the drawing up to fill the canvas.
 * `simple` keeps just the edge and a solid play glyph, for sizes too small to show the grooves.
 */
function sample(px, py, stroke, scale, simple) {
  const center = SIZE / 2
  // Back into the drawing's units, so the shapes below keep their numbers.
  const x = center + (px - center) / scale
  const y = center + (py - center) / scale

  // Line drawing of a record: the outer edge, two groove highlights and a play glyph as its label.
  const d = Math.hypot(x - center, y - center)
  const deg = Math.PI / 180
  const play = [
    [center - 62, center - 104],
    [center - 62, center + 104],
    [center + 112, center]
  ]
  const glyph = Math.min(
    segmentDistance(x, y, play[0], play[1]),
    segmentDistance(x, y, play[1], play[2]),
    segmentDistance(x, y, play[2], play[0])
  )
  const distance = simple
    ? Math.min(Math.abs(d - 340), insideTriangle(x, y, ...play) ? 0 : glyph)
    : Math.min(
        Math.abs(d - 340),
        arcDistance(x, y, center, center, 252, 195 * deg, 255 * deg),
        arcDistance(x, y, center, center, 252, 15 * deg, 75 * deg),
        glyph
      )

  // Brand gradient along the lines (green top-left to red bottom-right).
  const line = mix(GREEN, RED, Math.min(1, Math.max(0, ((px + py) / (2 * SIZE) - 0.15) / 0.7)))
  if (distance <= stroke) return [...line, 255]
  // The record itself: a dark disc in the app's surface colour, a touch lighter in the
  // middle, so the lines stay visible on a light taskbar. Nothing outside the edge.
  if (d <= 340) return [...mix(DISC_CENTER, DISC_EDGE, d / 340), 255]
  return [0, 0, 0, 0]
}

/** RGBA pixels of the drawing at `size` px, with lines `stroke` thick and `margin` px (at 1024) left around it. */
function render(size, stroke, margin, simple = false) {
  const scale = (SIZE / 2 - margin) / (340 + stroke)
  const step = SIZE / size
  const samples = size >= 256 ? SUPERSAMPLE : 8 // small sizes get more samples per pixel, for clean edges
  const pixels = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0, 0]
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const s = sample((x + (sx + 0.5) / samples) * step, (y + (sy + 0.5) / samples) * step, stroke, scale, simple)
          // Premultiply so transparent samples do not darken edges.
          acc[0] += s[0] * s[3]
          acc[1] += s[1] * s[3]
          acc[2] += s[2] * s[3]
          acc[3] += s[3]
        }
      }
      const o = (y * size + x) * 4
      pixels[o] = acc[3] ? Math.round(acc[0] / acc[3]) : 0
      pixels[o + 1] = acc[3] ? Math.round(acc[1] / acc[3]) : 0
      pixels[o + 2] = acc[3] ? Math.round(acc[2] / acc[3]) : 0
      pixels[o + 3] = Math.round(acc[3] / (samples * samples))
    }
  }
  return pixels
}

// ── Minimal PNG encoder (RGBA, 8-bit, no interlace) ──────────────────────────
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buffer) => {
  let c = 0xffffffff
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

/** A PNG file of `size`×`size` RGBA pixels. */
function encodePng(size, pixels) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8 // bit depth
  header[9] = 6 // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0 // filter: none
    pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

function write(name, size, stroke, margin, simple = false) {
  const out = resolve(BUILD, name)
  const png = encodePng(size, render(size, stroke, margin, simple))
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, png)
  console.log(`Wrote ${out} (${(png.length / 1024).toFixed(1)} KB)`)
}

// The app icon: lines bold enough for a 16 px taskbar, a little room around the record.
write('icon.png', SIZE, 30, 46)
// The tray, at 100%, 125%, 150% and 200% display scaling, drawn at each size so it stays crisp:
// the two smallest keep just the edge and a solid play glyph, the grooves would blur into it.
write('tray-16.png', 16, 44, 12, true)
write('tray-20.png', 20, 40, 12, true)
write('tray-24.png', 24, 24, 12)
write('tray-32.png', 32, 22, 12)

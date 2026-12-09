import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { EASE } from './parts'
import { locale } from '@/i18n'

/* ── Colours from a cover ─────────────────────────────────────────────── */

const palettes = new Map<string, Promise<string[] | null>>()

/**
 * Up to three vivid colours from a cover, as "r g b". Covers on other sites only
 * share their pixels when they allow it (CORS); otherwise there's no palette.
 */
export function coverPalette(src: string): Promise<string[] | null> {
  let palette = palettes.get(src)
  if (palette) return palette
  palette = new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => {
      try {
        const size = 28
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) return resolve(null)
        ctx.drawImage(img, 0, 0, size, size)
        const data = ctx.getImageData(0, 0, size, size).data
        // Bucket pixels by hue, weighted by how colourful they are.
        const buckets = Array.from({ length: 12 }, () => ({ r: 0, g: 0, b: 0, w: 0 }))
        for (let i = 0; i < data.length; i += 4) {
          const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
          const max = Math.max(r, g, b)
          const min = Math.min(r, g, b)
          const saturation = max ? (max - min) / max : 0
          const weight = saturation ** 1.5 * (max / 255) + 0.02
          let hue = 0
          if (max !== min) {
            if (max === r) hue = ((g - b) / (max - min) + 6) % 6
            else if (max === g) hue = (b - r) / (max - min) + 2
            else hue = (r - g) / (max - min) + 4
          }
          const bucket = buckets[Math.floor((hue / 6) * 12) % 12]
          bucket.r += r * weight
          bucket.g += g * weight
          bucket.b += b * weight
          bucket.w += weight
        }
        const colors = buckets
          .filter((b) => b.w > 0)
          .sort((a, b) => b.w - a.w)
          .slice(0, 3)
          .map((b) => {
            // Lift dark colours so they glow on the black stage.
            let [r, g, bl] = [b.r / b.w, b.g / b.w, b.b / b.w]
            const lift = 200 / Math.max(60, r, g, bl)
            if (lift > 1) [r, g, bl] = [r * lift, g * lift, bl * lift]
            return `${Math.min(255, Math.round(r))} ${Math.min(255, Math.round(g))} ${Math.min(255, Math.round(bl))}`
          })
        resolve(colors.length ? colors : null)
      } catch {
        // The cover's site didn't allow reading its pixels.
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = src
  })
  palettes.set(src, palette)
  return palette
}

/** The cover's colours, or `fallback` while they load (or when the cover won't share them). */
export function usePalette(src: string | undefined, fallback: string): string[] {
  const [colors, setColors] = useState<string[] | null>(null)
  useEffect(() => {
    let cancelled = false
    setColors(null)
    if (src) void coverPalette(src).then((p) => !cancelled && setColors(p))
    return () => {
      cancelled = true
    }
  }, [src])
  const base = colors ?? [fallback]
  return [base[0], base[1] ?? base[0], base[2] ?? base[1] ?? base[0]]
}

/* ── Aurora ───────────────────────────────────────────────────────────── */

const BLOBS = [
  { size: '62vmax', at: ['8%', '30%'], drift: [60, -40], seconds: 19 },
  { size: '52vmax', at: ['62%', '-10%'], drift: [-70, 50], seconds: 24 },
  { size: '46vmax', at: ['40%', '55%'], drift: [50, 60], seconds: 29 }
] as const

/** Slow-moving light in the colours of what's playing, behind everything. */
export function Aurora({ colors, intensity = 0.34 }: { colors: string[]; intensity?: number }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* A vignette keeps the edges dark, so the colour glows instead of flooding the screen. */}
      <div className="absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(5,4,6,0.78)_100%)]" />
      {BLOBS.map((blob, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full blur-[110px] mix-blend-screen"
          style={{
            width: blob.size,
            height: blob.size,
            left: blob.at[0],
            top: blob.at[1],
            backgroundColor: `rgb(${colors[i]} / ${intensity - i * 0.08})`,
            transition: 'background-color 1.8s ease'
          }}
          animate={{ x: [0, blob.drift[0], 0], y: [0, blob.drift[1], 0], scale: [1, 1.12, 1] }}
          transition={{ duration: blob.seconds, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  )
}

/* ── Dust in the light ────────────────────────────────────────────────── */

/**
 * A soft spotlight from above the turntable with dust drifting through it, the
 * specks brightest inside the beam. `beamX` is where the light falls (0..1).
 */
export function SpotlightDust({ beamX = 0.27 }: { beamX?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let width = 0
    let height = 0
    const resize = (): void => {
      const dpr = window.devicePixelRatio || 1
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    const specks = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.4 + Math.random() * 1.6,
      vx: (Math.random() - 0.5) * 0.00012,
      vy: -0.00004 - Math.random() * 0.00012,
      phase: Math.random() * Math.PI * 2
    }))

    let frame = 0
    let last = performance.now()
    const draw = (now: number): void => {
      const dt = Math.min(50, now - last)
      last = now
      ctx.clearRect(0, 0, width, height)
      for (const s of specks) {
        s.x += s.vx * dt
        s.y += s.vy * dt
        if (s.y < -0.02) {
          s.y = 1.02
          s.x = Math.random()
        }
        if (s.x < -0.02) s.x = 1.02
        if (s.x > 1.02) s.x = -0.02
        // The beam widens towards the bottom, like a real cone of light.
        const spread = 0.12 + s.y * 0.22
        const inBeam = Math.max(0, 1 - Math.abs(s.x - beamX) / spread)
        const twinkle = 0.55 + 0.45 * Math.sin(now / 900 + s.phase)
        const alpha = (0.05 + inBeam * 0.6) * twinkle
        if (alpha < 0.02) continue
        ctx.beginPath()
        ctx.arc(s.x * width, s.y * height, s.r * (0.8 + inBeam * 0.6), 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,248,230,${alpha})`
        ctx.fill()
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [beamX])

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-[5]">
      <div
        className="absolute inset-y-0 w-[46%] -translate-x-1/2"
        style={{
          left: `${beamX * 100}%`,
          background: 'conic-gradient(from 180deg at 50% -8%, transparent 158deg, rgba(255,246,225,0.07) 172deg, rgba(255,246,225,0.11) 180deg, rgba(255,246,225,0.07) 188deg, transparent 202deg)'
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
    </div>
  )
}

/* ── Memory tunnel ────────────────────────────────────────────────────── */

/**
 * Your year flashing past: covers fly out of the dark towards you, faster and
 * faster, until your number one lands in front of you in a flash of light.
 */
export function CoverTunnel({ covers, final, durationMs }: { covers: string[]; final?: string; durationMs: number }) {
  const [flights] = useState(() => {
    const count = Math.max(30, covers.length * 3)
    return Array.from({ length: count }, (_, i) => {
      const angle = Math.random() * Math.PI * 2
      // Each cover leaves a little sooner than the one before: the rush speeds up.
      const t = i / count
      return {
        src: covers[i % covers.length],
        x: Math.cos(angle) * (420 + Math.random() * 380),
        y: Math.sin(angle) * (260 + Math.random() * 240),
        delay: (1 - Math.sqrt(1 - t)) * (durationMs / 1000) * 0.62,
        duration: 1.15 - t * 0.6,
        tilt: (Math.random() - 0.5) * 40
      }
    })
  })
  const landAt = (durationMs / 1000) * 0.68

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden" style={{ perspective: 900 }}>
      {flights.map((f, i) =>
        f.src ? (
          <motion.img
            key={i}
            src={f.src}
            alt=""
            className="absolute top-1/2 left-1/2 size-56 -translate-x-1/2 -translate-y-1/2 rounded-lg object-cover shadow-2xl shadow-black/60"
            initial={{ x: 0, y: 0, z: -1800, opacity: 0, rotate: 0 }}
            animate={{ x: f.x, y: f.y, z: 700, opacity: [0, 1, 1, 0], rotate: f.tilt }}
            transition={{ duration: f.duration, delay: f.delay, ease: 'easeIn' }}
          />
        ) : null
      )}
      {final && (
        <motion.img
          src={final}
          alt=""
          className="absolute top-1/2 left-1/2 size-[min(46vh,380px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl object-cover shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)]"
          initial={{ z: -2400, opacity: 0, rotate: -12 }}
          animate={{ z: 0, opacity: 1, rotate: 0 }}
          transition={{ duration: 0.9, delay: landAt, ease: EASE }}
        />
      )}
      {/* The flash as it lands. */}
      <motion.div
        className="absolute inset-0 bg-white"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0, 0.85, 0] }}
        transition={{ duration: durationMs / 1000, times: [0, 0.8, 0.86, 1], ease: 'easeOut' }}
      />
    </div>
  )
}

/* ── Odometer ─────────────────────────────────────────────────────────── */

/** A number that rolls into place digit by digit, like the counter on a tape deck. */
export function Odometer({ value, delay = 0.2 }: { value: number; delay?: number }) {
  const text = value.toLocaleString(locale)
  const digits = [...text]
  let digitIndex = 0
  const digitCount = digits.filter((c) => /\d/.test(c)).length
  return (
    <span className="inline-flex overflow-hidden leading-none" aria-label={text}>
      {digits.map((char, i) => {
        if (!/\d/.test(char)) {
          return (
            <span key={i} aria-hidden="true" className="inline-block w-[0.25em]">
              {char.trim() ? char : ''}
            </span>
          )
        }
        const position = digitIndex++
        const target = Number(char)
        // Every column spins through a few full turns; the last digits spin longest.
        const turns = 2 + (digitCount - position)
        return (
          <span key={i} aria-hidden="true" className="relative inline-block h-[1em] overflow-hidden">
            <motion.span
              className="flex flex-col"
              initial={{ y: '0em' }}
              animate={{ y: `-${turns * 10 + target}em` }}
              transition={{ duration: 1.6 + position * 0.18, delay: delay + position * 0.06, ease: [0.2, 0.8, 0.25, 1] }}
            >
              {Array.from({ length: turns * 10 + 10 }, (_, d) => (
                <span key={d} className="block h-[1em]">
                  {d % 10}
                </span>
              ))}
            </motion.span>
          </span>
        )
      })}
    </span>
  )
}

/* ── Letters rising ───────────────────────────────────────────────────── */

/** Text whose letters rise out of the dark one after another. */
export function RisingLetters({ text, delay = 0.2, stagger = 0.11 }: { text: string; delay?: number; stagger?: number }) {
  return (
    <span className="inline-flex" aria-label={text} style={{ perspective: 600 }}>
      {[...text].map((char, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          className="inline-block"
          initial={{ opacity: 0, y: '0.5em', rotateX: 80, filter: 'blur(12px)' }}
          animate={{ opacity: 1, y: '0em', rotateX: 0, filter: 'blur(0px)' }}
          transition={{ duration: 1, delay: delay + i * stagger, ease: EASE }}
        >
          {char === ' ' ? ' ' : char}
        </motion.span>
      ))}
    </span>
  )
}

/* ── Floating covers ──────────────────────────────────────────────────── */

/** Your covers drifting slowly up behind a chapter at different depths, like memories surfacing. */
export function FloatingCovers({ covers }: { covers: string[] }) {
  const [items] = useState(() =>
    covers.slice(0, 9).map((src, i) => {
      const depth = Math.random()
      return {
        src,
        left: 8 + ((i * 37) % 84),
        size: 56 + depth * 70,
        blur: (1 - depth) * 5,
        opacity: 0.14 + depth * 0.22,
        duration: 16 + (1 - depth) * 10,
        delay: -Math.random() * 20,
        tilt: (Math.random() - 0.5) * 30
      }
    })
  )
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-[1] overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1 }}
    >
      {items.map((item, i) => (
        <motion.img
          key={i}
          src={item.src}
          alt=""
          className="absolute rounded-md object-cover shadow-xl shadow-black/40"
          style={{ left: `${item.left}%`, width: item.size, height: item.size, opacity: item.opacity, filter: `blur(${item.blur}px)` }}
          initial={{ top: '110%', rotate: item.tilt }}
          animate={{ top: '-20%', rotate: -item.tilt }}
          transition={{ duration: item.duration, delay: item.delay, repeat: Infinity, ease: 'linear' }}
        />
      ))}
    </motion.div>
  )
}

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { playScratch } from './vinylSounds'
import { cx } from '@/lib/format'

/** Where the year's spiral starts and ends, as fractions of the record's radius. */
const OUTER = 0.94
const INNER = 0.37
const LABEL = 0.31
/** One turn of the spiral per month. */
const TURNS = 12
/** Line segments drawn per day, so the spiral stays smooth. */
const STEPS = 5

/** Iridescent colours through the year: winter violet, spring green, summer gold, autumn rose. */
const SEASONS: [number, number, number][] = [
  [139, 92, 246],
  [56, 189, 248],
  [52, 211, 153],
  [250, 204, 21],
  [251, 113, 133],
  [192, 132, 252]
]

function seasonColor(t: number, alpha: number): string {
  const x = t * (SEASONS.length - 1)
  const i = Math.min(SEASONS.length - 2, Math.floor(x))
  const f = x - i
  const [r, g, b] = SEASONS[i].map((c, k) => Math.round(c + (SEASONS[i + 1][k] - c) * f))
  return `rgba(${r},${g},${b},${alpha})`
}

/** Radius of day `d` (fraction of the record radius). */
export function grooveRadius(d: number, total: number): number {
  return OUTER - (OUTER - INNER) * Math.min(1, Math.max(0, d / Math.max(1, total)))
}

function grooveAngle(d: number, total: number): number {
  return -Math.PI / 2 + (d / total) * TURNS * Math.PI * 2
}

/** Draws the record: a dark disc with fine grooves, and the year as a glowing spiral. */
function paint(canvas: HTMLCanvasElement, size: number, days: number[], highlight: number | null): void {
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(size * dpr)
  canvas.height = Math.round(size * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const c = size / 2
  const R = size / 2

  const disc = ctx.createRadialGradient(c, c, R * 0.2, c, c, R)
  disc.addColorStop(0, '#18171c')
  disc.addColorStop(0.8, '#0c0b0f')
  disc.addColorStop(1, '#050507')
  ctx.fillStyle = disc
  ctx.beginPath()
  ctx.arc(c, c, R, 0, Math.PI * 2)
  ctx.fill()

  // Micro-grooves: the texture of real vinyl.
  ctx.lineWidth = 0.5
  for (let r = R * 0.985; r > R * LABEL; r -= 1.6) {
    ctx.strokeStyle = `rgba(255,255,255,${0.018 + 0.012 * Math.sin(r * 0.9)})`
    ctx.beginPath()
    ctx.arc(c, c, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  const total = days.length
  const max = Math.max(1, ...days)
  ctx.lineCap = 'round'
  const segment = (d: number, width: number, style: string): void => {
    ctx.beginPath()
    for (let s = 0; s <= STEPS; s++) {
      const t = d + s / STEPS
      const r = grooveRadius(t, total) * R
      const a = grooveAngle(t, total)
      const x = c + Math.cos(a) * r
      const y = c + Math.sin(a) * r
      if (s === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.lineWidth = width
    ctx.strokeStyle = style
    ctx.stroke()
  }

  // Quiet days first, as faint grooves; then the days with music, glowing.
  for (let d = 0; d < total; d++) if (days[d] <= 0) segment(d, 0.7, 'rgba(255,255,255,0.07)')
  ctx.globalCompositeOperation = 'lighter'
  for (let d = 0; d < total; d++) {
    const level = days[d] / max
    if (level <= 0) continue
    const t = d / total
    segment(d, 1 + level * 5.5, seasonColor(t, 0.07 + level * 0.18))
    segment(d, 0.8 + level * 2.2, seasonColor(t, 0.35 + level * 0.65))
  }
  ctx.globalCompositeOperation = 'source-over'

  if (highlight !== null && highlight >= 0 && highlight < total) {
    for (let d = Math.max(0, highlight - 1); d <= Math.min(total - 1, highlight + 1); d++) {
      segment(d, 9, 'rgba(255,255,255,0.18)')
      segment(d, 3.2, 'rgba(255,255,255,0.95)')
    }
  }

  // The run-out groove between the year and the label.
  ctx.strokeStyle = 'rgba(255,255,255,0.06)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(c, c, R * (INNER - 0.025), 0, Math.PI * 2)
  ctx.stroke()
}

interface VinylRecordProps {
  size: number
  days: number[]
  /** Day to light up, e.g. the biggest day. */
  highlight?: number | null
  spinning?: boolean
  /** The centre label, which turns with the record. */
  label?: ReactNode
  /** Words set in a circle around the label. */
  ring?: string
  /** Grab and drag the record to scratch it, DJ style. */
  scratchable?: boolean
  /** Called on the first scratch, e.g. to hide a hint. */
  onScratch?: () => void
  className?: string
}

/**
 * A vinyl record pressed from a year of listening: every day is a stretch of
 * groove, one turn per month, brighter and wider the more you listened. The
 * light on the record stays still while it turns, like a real one.
 */
export function VinylRecord({ size, days, highlight = null, spinning = true, label, ring, scratchable = false, onScratch, className }: VinylRecordProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const hand = useRef({ angle: 0, last: null as number | null, at: 0, pointer: null as number | null })
  const [scratching, setScratching] = useState(false)

  const pointerAngle = (event: ReactPointerEvent<HTMLDivElement>): number => {
    const rect = event.currentTarget.getBoundingClientRect()
    return (Math.atan2(event.clientY - rect.top - rect.height / 2, event.clientX - rect.left - rect.width / 2) * 180) / Math.PI
  }

  const grab = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!scratchable || event.button !== 0) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    hand.current = { ...hand.current, last: pointerAngle(event), at: performance.now(), pointer: event.pointerId }
    setScratching(true)
    onScratch?.()
  }

  const move = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const h = hand.current
    if (h.pointer !== event.pointerId || h.last === null) return
    const angle = pointerAngle(event)
    let delta = angle - h.last
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
    const now = performance.now()
    h.angle += delta
    if (handRef.current) handRef.current.style.transform = `rotate(${h.angle}deg)`
    if (Math.abs(delta) > 0.6) playScratch(delta / Math.max(8, now - h.at))
    h.last = angle
    h.at = now
  }

  const release = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (hand.current.pointer !== event.pointerId) return
    event.stopPropagation()
    hand.current = { ...hand.current, last: null, pointer: null }
    setScratching(false)
  }

  useEffect(() => {
    if (canvasRef.current) paint(canvasRef.current, size, days, highlight)
  }, [size, days, highlight])

  const ringRadius = size * LABEL * 0.5 + 12
  return (
    <div
      className={cx('relative shrink-0 rounded-full', scratchable && 'cursor-grab touch-none active:cursor-grabbing', className)}
      style={{ width: size, height: size }}
      onPointerDown={grab}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onClick={(event) => scratchable && event.stopPropagation()}
    >
      {/* Your hand on the record turns it on top of the motor's spin, which stops while you hold it. */}
      <div ref={handRef} className="absolute inset-0 rounded-full">
      <div
        className="absolute inset-0 rounded-full shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]"
        style={{ animation: 'st-spin 7s linear infinite', animationPlayState: spinning && !scratching ? 'running' : 'paused' }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 size-full rounded-full" style={{ width: size, height: size }} />
        <div
          className="absolute overflow-hidden rounded-full bg-zinc-900 ring-1 ring-black/40"
          style={{ inset: size * (0.5 - LABEL / 2) }}
        >
          {label}
          <div className="absolute top-1/2 left-1/2 size-[9%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0c0b0f] ring-2 ring-white/15" />
        </div>
        {ring && (
          <svg className="pointer-events-none absolute inset-0" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
            <defs>
              <path
                id="st-vinyl-ring"
                d={`M ${size / 2} ${size / 2} m -${ringRadius} 0 a ${ringRadius} ${ringRadius} 0 1 1 ${ringRadius * 2} 0 a ${ringRadius} ${ringRadius} 0 1 1 -${ringRadius * 2} 0`}
              />
            </defs>
            <text className="fill-white/55" style={{ fontSize: Math.max(9, size * 0.022), letterSpacing: '0.3em', fontWeight: 700 }}>
              <textPath href="#st-vinyl-ring">{ring}</textPath>
            </text>
          </svg>
        )}
      </div>
      </div>
      {/* Studio light: still while the record turns. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full mix-blend-screen"
        style={{
          background:
            'conic-gradient(from 20deg, transparent 0deg, rgba(255,255,255,0.10) 28deg, transparent 62deg, transparent 180deg, rgba(255,255,255,0.07) 208deg, transparent 242deg)'
        }}
      />
    </div>
  )
}

/**
 * The tonearm, pivoting from the record's top right corner. `at` is where the
 * stylus sits (fraction of the radius); null lifts it off to its rest.
 */
export function Tonearm({ size, at, duration = 1.4 }: { size: number; at: number | null; duration?: number }) {
  const R = size / 2
  const pivot = { x: R + R * 1.06, y: R - R * 0.9 }
  const dx = R - pivot.x
  const dy = R - pivot.y
  const distance = Math.hypot(dx, dy)
  const length = distance * 0.98
  // Stylus on the circle of radius `r` around the centre, `length` away from the pivot.
  const angleFor = (r: number): number => {
    const cos = Math.min(1, Math.max(-1, (length * length + distance * distance - r * r) / (2 * length * distance)))
    return (Math.atan2(dy, dx) - Math.acos(cos)) * (180 / Math.PI)
  }
  const angle = at === null ? angleFor(R * 1.22) : angleFor(R * at)

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 overflow-visible"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
    >
      <circle cx={pivot.x} cy={pivot.y} r={R * 0.11} className="fill-zinc-800" />
      <circle cx={pivot.x} cy={pivot.y} r={R * 0.075} className="fill-zinc-600" />
      <g
        style={{
          transform: `rotate(${angle}deg)`,
          transformOrigin: `${pivot.x}px ${pivot.y}px`,
          transformBox: 'view-box',
          // A long, steady sweep follows the year; a short move eases like a hand placing the needle.
          transition: `transform ${duration}s ${duration > 3 ? 'linear' : 'cubic-bezier(0.22, 1, 0.36, 1)'}`
        }}
      >
        <rect x={pivot.x - R * 0.2} y={pivot.y - R * 0.03} width={R * 0.12} height={R * 0.06} rx={R * 0.015} className="fill-zinc-500" />
        <line
          x1={pivot.x}
          y1={pivot.y}
          x2={pivot.x + length - R * 0.06}
          y2={pivot.y}
          strokeWidth={R * 0.022}
          strokeLinecap="round"
          className="stroke-zinc-300"
        />
        <rect
          x={pivot.x + length - R * 0.09}
          y={pivot.y - R * 0.035}
          width={R * 0.12}
          height={R * 0.07}
          rx={R * 0.012}
          className="fill-zinc-200"
        />
        <circle cx={pivot.x + length} cy={pivot.y} r={R * 0.012} className="fill-amber-300" />
      </g>
      <circle cx={pivot.x} cy={pivot.y} r={R * 0.03} className="fill-zinc-300" />
    </svg>
  )
}

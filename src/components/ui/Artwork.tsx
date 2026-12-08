import { useCallback, useState } from 'react'
import { Disc3 } from 'lucide-react'
import { cx } from '@/lib/format'

interface ArtworkProps {
  src?: string
  alt: string
  className?: string
  rounded?: 'md' | 'lg' | 'xl' | 'full'
}

const RADIUS = { md: 'rounded-md', lg: 'rounded-lg', xl: 'rounded-xl', full: 'rounded-full' }

/** Cover art that fades in as it arrives, with a graceful placeholder when the image is missing or fails. */
export function Artwork({ src, alt, className, rounded = 'md' }: ArtworkProps) {
  // Each keyed by URL, so a new src starts over without an effect to reset it.
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [shownSrc, setShownSrc] = useState<string | null>(null)
  const [fadeSrc, setFadeSrc] = useState<string | null>(null)
  const radius = RADIUS[rounded]

  // Already in the cache (scrolling back, a remount): show it at once, no fade.
  const measure = useCallback(
    (img: HTMLImageElement | null) => {
      if (src && img?.complete && img.naturalWidth > 0) setShownSrc(src)
    },
    [src]
  )

  if (!src || failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cx('flex items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-900 text-zinc-600', radius, className)}
      >
        <Disc3 className="size-1/2 max-h-10 max-w-10" strokeWidth={1.5} />
      </div>
    )
  }
  return (
    <img
      ref={measure}
      src={src}
      alt={alt}
      loading="lazy"
      draggable={false}
      onLoad={() => {
        if (shownSrc === src) return
        setShownSrc(src)
        setFadeSrc(src)
      }}
      onError={() => setFailedSrc(src)}
      className={cx(
        'bg-zinc-900 object-cover',
        shownSrc !== src && 'opacity-0',
        fadeSrc === src && 'st-fade-in',
        radius,
        className
      )}
    />
  )
}

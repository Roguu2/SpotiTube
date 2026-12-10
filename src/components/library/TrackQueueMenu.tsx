import { useState, type ReactNode } from 'react'
import { Disc3, Ellipsis, ExternalLink, Heart, Link2, ListEnd, ListStart, Play, Radio, User } from 'lucide-react'
import type { UnifiedTrack } from '@core/types'
import { trackExternalUrl } from '@core/url'
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/Menu'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useLikesStore } from '@/store/useLikesStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { albumRefOf, artistRefOf } from '@/store/useCatalogStore'
import { toast } from '@/store/useToastStore'
import { cx } from '@/lib/format'
import { isRadio } from '@/lib/radio'
import { t } from '@/i18n'

interface TrackQueueMenuProps {
  track: UnifiedTrack
  onPlayNow: () => void
  /** Controlled so the row can also open it on right-click. */
  open: boolean
  onOpenChange: (open: boolean) => void
  className?: string
}

/** "⋯" / right-click menu on a track row: queue, radio, like, go to artist/album, copy/open link. */
export function TrackQueueMenu({ track, onPlayNow, open, onOpenChange, className }: TrackQueueMenuProps) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const playNext = usePlayerStore((s) => s.playNext)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const startRadio = usePlayerStore((s) => s.startRadio)
  const liked = useLikesStore((s) => !!s.liked[track.id])
  const toggleLike = useLikesStore((s) => s.toggle)
  const navigate = useLibraryStore((s) => s.navigate)

  const radio = isRadio(track)
  const firstArtist = !radio && track.artists.length > 0 ? artistRefOf(track.artists[0]) : null
  const albumRef = !radio ? albumRefOf(track) : null
  const externalUrl = trackExternalUrl(track)
  const serviceName = track.source === 'spotify' ? 'Spotify' : 'YouTube Music'

  const item = (icon: ReactNode, label: string, action: () => void) => (
    <MenuItem
      icon={icon}
      onSelect={() => {
        onOpenChange(false)
        action()
      }}
    >
      {label}
    </MenuItem>
  )

  const copyLink = (): void => {
    if (!externalUrl) return
    void navigator.clipboard
      .writeText(externalUrl)
      .then(() => toast.success(t('Link copied')))
      .catch(() => toast.error(t('Could not copy link')))
  }

  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        aria-label={t('More options for {title}', { title: track.title })}
        title={t('More options')}
        onClick={(e) => {
          e.stopPropagation()
          onOpenChange(!open)
        }}
        className={cx(
          'inline-flex size-7 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-zinc-100',
          open && 'bg-white/10 text-zinc-100',
          className
        )}
      >
        <Ellipsis size={16} />
      </button>
      <Menu anchor={anchor} open={open} onClose={() => onOpenChange(false)} className="w-56">
        {item(<Play size={14} />, t('Play now'), onPlayNow)}
        {item(<ListStart size={14} />, t('Play next'), () => void playNext([track]))}
        {item(<ListEnd size={14} />, t('Add to queue'), () => void addToQueue([track]))}
        {!radio && item(<Radio size={14} />, t('Start radio'), () => void startRadio(track))}
        {!radio && (
          <>
            <MenuSeparator />
            {item(
              <Heart size={14} className={liked ? 'text-spotify' : undefined} fill={liked ? 'currentColor' : 'none'} />,
              liked ? t('Remove from likes') : t('Like'),
              () => void toggleLike(track)
            )}
            {firstArtist &&
              item(<User size={14} />, t('Go to artist'), () => {
                useSettingsStore.getState().toggleNowPlaying(false)
                navigate({ kind: 'artist', ref: firstArtist })
              })}
            {albumRef &&
              item(<Disc3 size={14} />, t('Go to album'), () => {
                useSettingsStore.getState().toggleNowPlaying(false)
                navigate({ kind: 'album', ref: albumRef })
              })}
          </>
        )}
        {externalUrl && (
          <>
            <MenuSeparator />
            {item(<Link2 size={14} />, t('Copy link'), copyLink)}
            {item(<ExternalLink size={14} />, t('Open on {service}', { service: serviceName }), () => {
              window.open(externalUrl, '_blank', 'noopener,noreferrer')
            })}
          </>
        )}
      </Menu>
    </>
  )
}

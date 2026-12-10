import { useCallback, useRef, useState, type FormEvent } from 'react'
import { Check, ListPlus, Plus } from 'lucide-react'
import type { UnifiedTrack } from '@core/types'
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui/Menu'
import { SourceIcon } from '@/components/ui/SourceBadge'
import { useLibraryStore } from '@/store/useLibraryStore'
import { cx } from '@/lib/format'
import { t, tn } from '@/i18n'

interface AddToHybridMenuProps {
  tracks: UnifiedTrack[]
  /** Hide this playlist from the targets (e.g. when browsing it). */
  excludePlaylistId?: string
  /** Custom trigger renderer; defaults to an icon button. */
  trigger?: (props: { ref: (el: HTMLButtonElement | null) => void; onClick: () => void; open: boolean }) => React.ReactNode
  className?: string
}

/** Adds tracks from any source to a SpotiTube Hybrid playlist, or creates a new one inline. */
export function AddToHybridMenu({ tracks, excludePlaylistId, trigger, className }: AddToHybridMenuProps) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const playlists = useLibraryStore((s) => s.playlists)
  const cachedTracks = useLibraryStore((s) => s.tracks)
  const addToHybrid = useLibraryStore((s) => s.addToHybrid)
  const createHybrid = useLibraryStore((s) => s.createHybrid)
  const hybrids = playlists.filter((p) => p.source === 'hybrid' && p.id !== excludePlaylistId)
  const singleId = tracks.length === 1 ? tracks[0].id : null

  const close = useCallback(() => {
    setOpen(false)
    setCreating(false)
    setName('')
  }, [])

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (!name.trim()) return
    close()
    await createHybrid(name, tracks)
  }

  return (
    <>
      {trigger ? (
        trigger({ ref: setAnchor, onClick: () => setOpen((o) => !o), open })
      ) : (
        <button
          ref={setAnchor}
          type="button"
          aria-label={t('Add to playlist')}
          title={t('Add to playlist')}
          onClick={(e) => {
            e.stopPropagation()
            setOpen((o) => !o)
          }}
          className={cx(
            'inline-flex size-7 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-zinc-100',
            open && 'bg-white/10 text-zinc-100',
            className
          )}
        >
          <ListPlus size={16} />
        </button>
      )}

      <Menu anchor={anchor} open={open} onClose={close} className="w-64">
        <MenuLabel>
          {tracks.length === 1
            ? t('Add to playlist')
            : tn(tracks.length, 'Add {n} track to playlist', 'Add {n} tracks to playlist')}
        </MenuLabel>
        <div className="max-h-64 overflow-y-auto">
          {hybrids.map((p) => {
            const alreadyIn = singleId !== null && !!cachedTracks[p.id]?.tracks.some((tr) => tr.id === singleId)
            return (
              <MenuItem
                key={p.id}
                icon={alreadyIn ? <Check size={14} className="text-spotify" /> : <SourceIcon source="hybrid" size={14} />}
                onSelect={() => {
                  close()
                  void addToHybrid(p.id, tracks)
                }}
              >
                <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                  <span className="truncate">{p.name}</span>
                  {alreadyIn && <span className="shrink-0 text-[11px] text-zinc-500">{t('Added')}</span>}
                </span>
              </MenuItem>
            )
          })}
          {hybrids.length === 0 && <p className="px-2.5 py-1.5 text-[12.5px] text-zinc-500">{t('No playlists yet.')}</p>}
        </div>
        <MenuSeparator />
        {creating ? (
          <form onSubmit={submit} className="flex gap-1.5 p-1">
            <input
              ref={inputRef}
              autoFocus
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('Playlist name')}
              aria-label={t('New playlist name')}
              className="h-8 min-w-0 flex-1 rounded-md bg-black/40 px-2 text-[13px] text-zinc-100 ring-1 ring-white/10 outline-none placeholder:text-zinc-600 focus:ring-white/30"
            />
            <button
              type="submit"
              disabled={!name.trim()}
              className="h-8 rounded-md bg-zinc-100 px-2.5 text-xs font-semibold text-zinc-950 disabled:opacity-40"
            >
              {t('Create')}
            </button>
          </form>
        ) : (
          <MenuItem icon={<Plus size={14} />} onSelect={() => setCreating(true)}>
            {t('New playlist…')}
          </MenuItem>
        )}
      </Menu>
    </>
  )
}

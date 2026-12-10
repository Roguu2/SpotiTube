import { useState, type FormEvent } from 'react'
import { Link2, LoaderCircle, Upload } from 'lucide-react'
import { parseMusicUrl } from '@core/url'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/IconButton'
import { SourceBadge } from '@/components/ui/SourceBadge'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { toast } from '@/store/useToastStore'
import { errorText } from '@/lib/util'
import { t, tn } from '@/i18n'

/** Lets anyone bring in a public Spotify or YouTube Music playlist from a link — no account required. */
export function ImportLinkModal() {
  const open = useSettingsStore((s) => s.importLinkOpen)
  const setOpen = useSettingsStore((s) => s.setImportLinkOpen)
  const createHybrid = useLibraryStore((s) => s.createHybrid)
  const navigate = useLibraryStore((s) => s.navigate)
  const startRadio = usePlayerStore((s) => s.startRadio)

  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState<'link' | 'file' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const parsed = parseMusicUrl(url)

  const close = (): void => {
    if (busy) return
    setOpen(false)
    setError(null)
    setUrl('')
  }

  const submitLink = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (!parsed || busy) return
    setBusy('link')
    setError(null)
    try {
      const resolved = await window.electronAPI.library.openUrl(url.trim())
      if (resolved.kind === 'track') {
        setOpen(false)
        setUrl('')
        await startRadio(resolved.track, { quiet: true })
        return
      }
      if (resolved.kind === 'playlist') {
        const created = await createHybrid(resolved.playlist.name, resolved.tracks)
        if (created) {
          setOpen(false)
          setUrl('')
          navigate({ kind: 'playlist', playlistId: created.id })
          if (resolved.truncated) {
            toast.info(t('Imported the first 100 tracks — connect Spotify or import a CSV file for larger playlists'))
          }
        }
        return
      }
      if (resolved.kind === 'album') {
        if (resolved.playlist && resolved.tracks?.length) {
          const created = await createHybrid(resolved.playlist.name, resolved.tracks)
          if (created) {
            setOpen(false)
            setUrl('')
            navigate({ kind: 'playlist', playlistId: created.id })
            return
          }
        }
        setOpen(false)
        setUrl('')
        navigate({ kind: 'album', ref: resolved.ref })
      }
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(null)
    }
  }

  const importFile = async (): Promise<void> => {
    if (busy) return
    setBusy('file')
    setError(null)
    try {
      const result = await window.electronAPI.hybrid.importPlaylists()
      if (!result.canceled) {
        setOpen(false)
        setUrl('')
        toast.success(
          tn(result.importedCount, 'Imported {n} playlist ({tracks} tracks)', 'Imported {n} playlists ({tracks} tracks)', {
            tracks: result.trackCount
          })
        )
      }
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={t('Import playlist from link')}
      description={t('Paste any public Spotify or YouTube Music playlist link — no account sign-in needed.')}
    >
      <div className="space-y-5 px-6 py-5">
        <form onSubmit={(e) => void submitLink(e)} className="space-y-3">
          <div className="relative">
            <Link2 size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              autoFocus
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value)
                setError(null)
              }}
              placeholder="https://open.spotify.com/playlist/… / https://music.youtube.com/playlist?list=…"
              aria-label={t('Playlist link')}
              className="h-10 w-full rounded-xl bg-black/40 pr-3 pl-9 text-[13.5px] text-zinc-100 ring-1 ring-white/15 outline-none placeholder:text-zinc-600 focus:ring-white/30"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 text-[12px] text-zinc-400">
              {parsed ? (
                <span className="inline-flex items-center gap-2">
                  <SourceBadge source={parsed.service} variant="tag" />
                  <span>
                    {parsed.kind === 'playlist'
                      ? t('Ready to import playlist')
                      : parsed.kind === 'album'
                        ? t('Ready to import album')
                        : t('Ready to play track')}
                  </span>
                </span>
              ) : (
                t('Works with public Spotify playlists (up to 100 tracks without login) and YouTube playlists.')
              )}
            </div>
            <Button type="submit" size="sm" variant="primary" disabled={!parsed || busy !== null}>
              {busy === 'link' ? <LoaderCircle size={14} className="animate-spin" /> : null}
              {t('Import')}
            </Button>
          </div>
        </form>

        {error && <p className="rounded-xl bg-red-500/10 px-3.5 py-2.5 text-[12.5px] text-red-300 ring-1 ring-red-500/20">{error}</p>}

        <div className="flex items-center justify-between gap-4 border-t border-white/6 pt-4">
          <p className="text-[12px] leading-relaxed text-zinc-500">
            {t('Have a larger Spotify playlist? Export it as CSV (e.g. with Exportify) or load a SpotiTube JSON backup.')}
          </p>
          <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void importFile()}>
            {busy === 'file' ? <LoaderCircle size={13} className="animate-spin" /> : <Upload size={13} />}
            {t('Import CSV / JSON')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

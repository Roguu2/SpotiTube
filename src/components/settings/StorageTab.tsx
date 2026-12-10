import { useEffect, useState } from 'react'
import { Download, LoaderCircle, Upload } from 'lucide-react'
import type { StorageUsage } from '@core/ipc'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/IconButton'
import { useHistoryStore } from '@/store/useHistoryStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { toast } from '@/store/useToastStore'
import { errorText } from '@/lib/util'
import { locale, t, tn } from '@/i18n'
import { Card, Note, Row } from './parts'

/* ── Storage & privacy ───────────────────────────────────────────────── */

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(0, Math.round(bytes / 1024))} KB`
  return `${Math.round(bytes / (1024 * 1024))} MB`
}

export function StorageTab() {
  const playCount = useHistoryStore((s) => s.plays.length)
  const clearHistory = useHistoryStore((s) => s.clear)
  const hybridCount = useLibraryStore((s) => s.playlists.filter((p) => p.source === 'hybrid').length)
  const [storage, setStorage] = useState<StorageUsage | null>(null)
  const [clearingCache, setClearingCache] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [transferring, setTransferring] = useState<'export' | 'import' | null>(null)

  useEffect(() => {
    void window.electronAPI.storage.getUsage().then(setStorage)
  }, [])

  const exportBackup = async (): Promise<void> => {
    setTransferring('export')
    try {
      const result = await window.electronAPI.hybrid.exportPlaylists()
      if (result.saved) {
        toast.success(tn(result.playlistCount, 'Exported {n} playlist', 'Exported {n} playlists'))
      }
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setTransferring(null)
    }
  }

  const importBackup = async (): Promise<void> => {
    setTransferring('import')
    try {
      const result = await window.electronAPI.hybrid.importPlaylists()
      if (!result.canceled) {
        toast.success(
          tn(result.importedCount, 'Imported {n} playlist ({tracks} tracks)', 'Imported {n} playlists ({tracks} tracks)', {
            tracks: result.trackCount
          })
        )
      }
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setTransferring(null)
    }
  }

  return (
    <>
      <Card title={t('On this computer')}>
        <Row
          label={t('Listening history')}
          description={
            <>
              {playCount
                ? tn(playCount, '{n} play saved.', '{n} plays saved.', { n: playCount.toLocaleString(locale) })
                : t('Nothing saved yet.')}
              {storage &&
                ` ${t('SpotiTube keeps the last {plays} plays from up to {months} months; older ones are removed on their own.', {
                  plays: storage.maxPlays.toLocaleString(locale),
                  months: Math.round(storage.maxPlayAgeDays / 30)
                })}`}
            </>
          }
        >
          <Button size="sm" variant="secondary" disabled={!playCount} onClick={() => setConfirmClear(true)}>
            {t('Clear')}
          </Button>
          <ConfirmDialog
            open={confirmClear}
            title={t('Clear listening history?')}
            confirmLabel={t('Clear history')}
            onConfirm={clearHistory}
            onClose={() => setConfirmClear(false)}
          >
            {tn(playCount, "Your {n} saved play will be deleted. This can't be undone.", "All {n} saved plays will be deleted. This can't be undone.", {
              n: playCount.toLocaleString(locale)
            })}
          </ConfirmDialog>
        </Row>
        <Row
          label={t('Cache')}
          description={
            storage
              ? t('Player files and covers: {used} of at most {limit}. Clearing it is safe; it fills up again as you listen.', {
                  used: formatBytes(storage.cacheBytes),
                  limit: formatBytes(storage.cacheLimitBytes)
                })
              : t('Checking…')
          }
        >
          <Button
            size="sm"
            variant="secondary"
            disabled={!storage || storage.cacheBytes === 0 || clearingCache}
            onClick={() => {
              setClearingCache(true)
              void window.electronAPI.storage
                .clearCache()
                .then(setStorage)
                .finally(() => setClearingCache(false))
            }}
          >
            {clearingCache ? <LoaderCircle size={13} className="animate-spin" /> : t('Clear')}
          </Button>
        </Row>
      </Card>
      <Card title={t('Playlist backup')}>
        <Row
          label={t('Export or import your playlists')}
          description={t('Save your SpotiTube playlists as JSON, or import a SpotiTube backup or Exportify CSV from Spotify.')}
        >
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" disabled={hybridCount === 0 || transferring !== null} onClick={() => void exportBackup()}>
              {transferring === 'export' ? <LoaderCircle size={13} className="animate-spin" /> : <Download size={13} />}
              {t('Export')}
            </Button>
            <Button size="sm" variant="secondary" disabled={transferring !== null} onClick={() => void importBackup()}>
              {transferring === 'import' ? <LoaderCircle size={13} className="animate-spin" /> : <Upload size={13} />}
              {t('Import')}
            </Button>
          </div>
        </Row>
      </Card>
      <Note>
        {t(
          "SpotiTube has no account or server of its own. Your history, playlists and settings stay on this computer; sign-ins and cookies are encrypted with your computer's keychain and only sent to Spotify and YouTube."
        )}
      </Note>
    </>
  )
}

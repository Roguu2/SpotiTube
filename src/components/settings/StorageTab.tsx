import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import type { StorageUsage } from '@core/ipc'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/IconButton'
import { useHistoryStore } from '@/store/useHistoryStore'
import { Card, Note, Row } from './parts'

/* ── Storage & privacy ───────────────────────────────────────────────── */

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(0, Math.round(bytes / 1024))} KB`
  return `${Math.round(bytes / (1024 * 1024))} MB`
}

export function StorageTab() {
  const playCount = useHistoryStore((s) => s.plays.length)
  const clearHistory = useHistoryStore((s) => s.clear)
  const [storage, setStorage] = useState<StorageUsage | null>(null)
  const [clearingCache, setClearingCache] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    void window.electronAPI.storage.getUsage().then(setStorage)
  }, [])

  return (
    <>
      <Card title="On this computer">
        <Row
          label="Listening history"
          description={
            <>
              {playCount ? `${playCount.toLocaleString()} plays saved.` : 'Nothing saved yet.'}
              {storage &&
                ` SpotiTube keeps the last ${storage.maxPlays.toLocaleString()} plays from up to ${Math.round(storage.maxPlayAgeDays / 30)} months; older ones are removed on their own.`}
            </>
          }
        >
          <Button size="sm" variant="secondary" disabled={!playCount} onClick={() => setConfirmClear(true)}>
            Clear
          </Button>
          <ConfirmDialog
            open={confirmClear}
            title="Clear listening history?"
            confirmLabel="Clear history"
            onConfirm={clearHistory}
            onClose={() => setConfirmClear(false)}
          >
            All {playCount.toLocaleString()} saved plays will be deleted. This can't be undone.
          </ConfirmDialog>
        </Row>
        <Row
          label="Cache"
          description={
            storage
              ? `Player files and covers: ${formatBytes(storage.cacheBytes)} of at most ${formatBytes(storage.cacheLimitBytes)}. Clearing it is safe; it fills up again as you listen.`
              : 'Checking…'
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
            {clearingCache ? <LoaderCircle size={13} className="animate-spin" /> : 'Clear'}
          </Button>
        </Row>
      </Card>
      <Note>
        SpotiTube has no account or server of its own. Your history, playlists and settings stay on this computer; sign-ins and cookies are
        encrypted with your computer's keychain and only sent to Spotify and YouTube.
      </Note>
    </>
  )
}

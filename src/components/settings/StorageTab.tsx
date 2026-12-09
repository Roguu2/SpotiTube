import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import type { StorageUsage } from '@core/ipc'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/IconButton'
import { useHistoryStore } from '@/store/useHistoryStore'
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
  const [storage, setStorage] = useState<StorageUsage | null>(null)
  const [clearingCache, setClearingCache] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    void window.electronAPI.storage.getUsage().then(setStorage)
  }, [])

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
      <Note>
        {t(
          "SpotiTube has no account or server of its own. Your history, playlists and settings stay on this computer; sign-ins and cookies are encrypted with your computer's keychain and only sent to Spotify and YouTube."
        )}
      </Note>
    </>
  )
}

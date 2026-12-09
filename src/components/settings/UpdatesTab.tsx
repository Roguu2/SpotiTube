import { ArrowDownToLine, LoaderCircle, RotateCw } from 'lucide-react'
import type { UpdateState } from '@core/ipc'
import { Button } from '@/components/ui/IconButton'
import { useSettingsStore } from '@/store/useSettingsStore'
import { useUpdateStore } from '@/store/useUpdateStore'
import { t } from '@/i18n'
import { Card, ExternalButton, Row, SettingToggle } from './parts'

/* ── Updates ─────────────────────────────────────────────────────────── */

export function UpdatesTab() {
  const settings = useSettingsStore((s) => s.settings)
  const updateSettings = useSettingsStore((s) => s.update)
  const update = useUpdateStore((s) => s.update)
  const check = useUpdateStore((s) => s.check)
  const download = useUpdateStore((s) => s.download)
  const install = useUpdateStore((s) => s.install)

  if (!settings || !update) return null
  const busy = update.status === 'checking' || update.status === 'downloading'

  const statusText: Record<UpdateState['status'], string> = {
    idle: t('Not checked yet'),
    checking: t('Checking for updates…'),
    available: t('Version {version} is available', { version: update.version ?? '' }),
    'not-available': t('You have the latest version'),
    downloading: t('Downloading {version}… {percent}%', { version: update.version ?? '', percent: Math.round(update.progress?.percent ?? 0) }),
    downloaded: t('Version {version} is ready to install', { version: update.version ?? '' }),
    error: update.error ?? t('Update check failed'),
    unsupported: t('Updates are only available in installed builds')
  }

  return (
    <>
      <Card>
        <Row
          label={
            <>
              SpotiTube <span className="tabular-nums">v{update.currentVersion}</span>
            </>
          }
          description={
            <>
              <span className={update.status === 'error' ? 'text-red-300' : undefined}>{statusText[update.status]}</span>
              {update.status === 'downloading' && (
                <span className="mt-2 block h-1 w-48 overflow-hidden rounded-full bg-white/10">
                  <span className="block h-full bg-spotify transition-[width]" style={{ width: `${Math.round(update.progress?.percent ?? 0)}%` }} />
                </span>
              )}
            </>
          }
        >
          {update.status === 'downloaded' ? (
            <Button variant="primary" onClick={() => void install()}>
              <RotateCw size={14} /> {t('Restart to update')}
            </Button>
          ) : update.status === 'available' ? (
            <Button variant="primary" onClick={() => void download()}>
              <ArrowDownToLine size={14} /> {t('Download')}
            </Button>
          ) : (
            <Button variant="secondary" disabled={busy || update.status === 'unsupported'} onClick={() => void check()}>
              {update.status === 'checking' && <LoaderCircle size={14} className="animate-spin" />}
              {t('Check for updates')}
            </Button>
          )}
        </Row>
        {update.releaseNotes && (update.status === 'available' || update.status === 'downloading' || update.status === 'downloaded') && (
          <div className="max-h-40 overflow-y-auto px-4 py-3 text-[12.5px] leading-relaxed whitespace-pre-line text-zinc-400">{update.releaseNotes}</div>
        )}
        {update.status === 'error' && (
          <div className="px-4 py-3">
            <ExternalButton href={update.releasesUrl}>{t('Download the latest version manually')}</ExternalButton>
          </div>
        )}
      </Card>
      <Card>
        <SettingToggle
          label={t('Automatic updates')}
          description={t('Check for new versions in the background and download them; they install the next time SpotiTube restarts.')}
          checked={settings.autoUpdate}
          onChange={(v) => void updateSettings({ autoUpdate: v })}
        />
      </Card>
    </>
  )
}

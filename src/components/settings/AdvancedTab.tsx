import { useEffect, useState } from 'react'
import { useSettingsStore } from '@/store/useSettingsStore'
import { cx } from '@/lib/format'
import { t } from '@/i18n'
import { Card, RowText, inputClass } from './parts'

/* ── Advanced ────────────────────────────────────────────────────────── */

export function AdvancedTab() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const [ytDlpPath, setYtDlpPath] = useState(settings?.ytDlpPath ?? '')

  useEffect(() => setYtDlpPath(settings?.ytDlpPath ?? ''), [settings?.ytDlpPath])

  if (!settings) return null
  const save = (): void => {
    if (ytDlpPath.trim() !== settings.ytDlpPath) void update({ ytDlpPath })
  }

  return (
    <Card title={t('Playback fallback')}>
      <div className="space-y-2.5 px-4 py-3.5">
        <RowText
          label={t('yt-dlp (optional)')}
          description={t(
            'If YouTube refuses every other way to stream a song, SpotiTube can ask the yt-dlp tool instead. Leave this empty to use yt-dlp from your PATH, or give the full path to the program.'
          )}
        />
        <input
          value={ytDlpPath}
          onChange={(e) => setYtDlpPath(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          spellCheck={false}
          aria-label={t('yt-dlp path')}
          placeholder="C:\Tools\yt-dlp.exe"
          className={cx(inputClass, 'font-mono')}
        />
      </div>
    </Card>
  )
}

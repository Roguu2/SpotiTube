import { useEffect, useState } from 'react'
import type { LanguageChoice } from '@core/i18n'
import type { DiscordStatusDisplay } from '@core/ipc'
import { useSettingsStore } from '@/store/useSettingsStore'
import { cx } from '@/lib/format'
import { languageChoice, setLanguageChoice, t } from '@/i18n'
import { Card, Row, SettingToggle } from './parts'

const DISCORD_DISPLAY_CHOICES: { value: DiscordStatusDisplay; label: () => string }[] = [
  { value: 'track', label: () => t('Song') },
  { value: 'artist', label: () => t('Artist') },
  { value: 'app', label: () => 'SpotiTube' }
]

/** Language names are written in their own language, so anyone can find theirs. */
const LANGUAGES: { value: LanguageChoice; label: () => string }[] = [
  { value: 'auto', label: () => t('Same as system') },
  { value: 'en', label: () => 'English' },
  { value: 'pl', label: () => 'Polski' }
]

function LanguageRow() {
  const current = languageChoice()
  return (
    <Row label={t('Language')} description={t('The language SpotiTube is shown in. The window reloads to switch.')}>
      <select
        aria-label={t('Language')}
        value={current}
        onChange={(e) => void setLanguageChoice(e.target.value as LanguageChoice)}
        className="h-9 rounded-lg bg-black/30 px-2.5 text-[13px] text-zinc-100 ring-1 ring-white/10 outline-none focus:ring-white/30"
      >
        {LANGUAGES.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label()}
          </option>
        ))}
      </select>
    </Row>
  )
}

/* ── App & window ────────────────────────────────────────────────────── */

/** Start with Windows / open at login on macOS; Linux desktops handle autostart themselves. */
function AutostartToggle() {
  const platform = useSettingsStore((s) => s.appInfo?.platform)
  const [enabled, setEnabled] = useState<boolean | null>(null)

  useEffect(() => {
    void window.electronAPI.app.getAutostart().then(setEnabled)
  }, [])

  if (platform === 'linux' || enabled === null) return null
  return (
    <SettingToggle
      label={platform === 'darwin' ? t('Open at login') : t('Start with Windows')}
      description={t('Open SpotiTube automatically when you sign in to your computer.')}
      checked={enabled}
      onChange={(v) => {
        setEnabled(v)
        void window.electronAPI.app.setAutostart(v).then(setEnabled)
      }}
    />
  )
}

export function AppTab() {
  const settings = useSettingsStore((s) => s.settings)
  const appInfo = useSettingsStore((s) => s.appInfo)
  const update = useSettingsStore((s) => s.update)
  if (!settings) return null

  return (
    <>
      <Card title={t('Language')}>
        <LanguageRow />
      </Card>
      <Card title={t('Starting and closing')}>
        <AutostartToggle />
        <SettingToggle
          label={t('Keep playing when the window is closed')}
          description={t('Closing the window hides SpotiTube in the system tray and the music goes on. Quit it from the tray icon.')}
          checked={settings.closeToTray}
          onChange={(v) => void update({ closeToTray: v })}
        />
      </Card>
      <Card title={t('Letting you know')}>
        <SettingToggle
          label={t('Song notifications')}
          description={t('A quiet system notification with the cover when a new song starts while SpotiTube is in the background.')}
          checked={settings.trackNotifications}
          onChange={(v) => void update({ trackNotifications: v })}
        />
        <SettingToggle
          label={t("Show what you're playing on Discord")}
          description={
            appInfo?.discordAvailable
              ? t('Your Discord profile shows the song while it plays. Discord has to be running on this computer.')
              : t('Not available in this build yet.')
          }
          checked={settings.discordPresence && !!appInfo?.discordAvailable}
          disabled={!appInfo?.discordAvailable}
          onChange={(v) => void update({ discordPresence: v })}
        />
        {settings.discordPresence && appInfo?.discordAvailable && (
          <Row
            label={t('Under your name on Discord')}
            description={t('What appears next to the music note in server member lists.')}
          >
            <div role="radiogroup" aria-label={t('Under your name on Discord')} className="flex rounded-full bg-white/[0.06] p-0.5 text-[12.5px]">
              {DISCORD_DISPLAY_CHOICES.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  role="radio"
                  aria-checked={settings.discordStatusDisplay === choice.value}
                  onClick={() => void update({ discordStatusDisplay: choice.value })}
                  className={cx(
                    'rounded-full px-3 py-1.5 font-medium whitespace-nowrap text-zinc-400 transition duration-150 hover:text-zinc-100',
                    settings.discordStatusDisplay === choice.value && 'bg-white/15 text-white shadow-sm'
                  )}
                >
                  {choice.label()}
                </button>
              ))}
            </div>
          </Row>
        )}
      </Card>
      <Card title={t('Library')}>
        <SettingToggle
          label={t('Show sample playlists')}
          description={t('Until an account is connected, show a few example Spotify and YouTube Music playlists to try things out.')}
          checked={settings.showDemoContent}
          onChange={(v) => void update({ showDemoContent: v })}
        />
      </Card>
    </>
  )
}

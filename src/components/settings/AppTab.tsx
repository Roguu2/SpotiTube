import { useEffect, useState } from 'react'
import { useSettingsStore } from '@/store/useSettingsStore'
import { Card, SettingToggle } from './parts'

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
      label={platform === 'darwin' ? 'Open at login' : 'Start with Windows'}
      description="Open SpotiTube automatically when you sign in to your computer."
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
      <Card title="Starting and closing">
        <AutostartToggle />
        <SettingToggle
          label="Keep playing when the window is closed"
          description="Closing the window hides SpotiTube in the system tray and the music goes on. Quit it from the tray icon."
          checked={settings.closeToTray}
          onChange={(v) => void update({ closeToTray: v })}
        />
      </Card>
      <Card title="Letting you know">
        <SettingToggle
          label="Song notifications"
          description="A quiet system notification with the cover when a new song starts while SpotiTube is in the background."
          checked={settings.trackNotifications}
          onChange={(v) => void update({ trackNotifications: v })}
        />
        <SettingToggle
          label="Show what you're playing on Discord"
          description={
            appInfo?.discordAvailable
              ? 'Your Discord profile shows the song while it plays. Discord has to be running on this computer.'
              : 'Not available in this build yet.'
          }
          checked={settings.discordPresence && !!appInfo?.discordAvailable}
          disabled={!appInfo?.discordAvailable}
          onChange={(v) => void update({ discordPresence: v })}
        />
      </Card>
      <Card title="Library">
        <SettingToggle
          label="Show sample playlists"
          description="Until an account is connected, show a few example Spotify and YouTube Music playlists to try things out."
          checked={settings.showDemoContent}
          onChange={(v) => void update({ showDemoContent: v })}
        />
      </Card>
    </>
  )
}

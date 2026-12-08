import { useSettingsStore } from '@/store/useSettingsStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { Card, SettingToggle } from './parts'

/* ── Playback ────────────────────────────────────────────────────────── */

export function PlaybackTab() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const setAutoplayEnabled = usePlayerStore((s) => s.setAutoplayEnabled)
  if (!settings) return null

  return (
    <>
      <Card title="What plays">
        <SettingToggle
          label="Autoplay similar songs"
          description="When your queue runs out, keep going with songs like the last one. Your own queue always plays first."
          checked={settings.autoplay}
          onChange={(v) => void setAutoplayEnabled(v)}
        />
        <SettingToggle
          label="Resume where you left off"
          description="When SpotiTube opens, bring back your queue and the song you were on, paused at the same moment."
          checked={settings.restoreSession}
          onChange={(v) => void update({ restoreSession: v })}
        />
      </Card>
      <Card title="Sound">
        <SettingToggle
          label="Smooth fades"
          description="Fade the music in and out briefly when you skip, pause or resume, instead of cutting it off."
          checked={settings.smoothFades}
          onChange={(v) => void update({ smoothFades: v })}
        />
        <SettingToggle
          label="Play a stand-in when a song can't be found"
          description="If no version of a song can be streamed (for example offline), play a short generated preview instead of skipping it."
          checked={settings.syntheticFallback}
          onChange={(v) => void update({ syntheticFallback: v })}
        />
      </Card>
    </>
  )
}

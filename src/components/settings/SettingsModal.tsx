import { useState } from 'react'
import { AppWindow, ArrowDownToLine, HardDrive, Link2, Music2, Wrench, type LucideIcon } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { useSettingsStore } from '@/store/useSettingsStore'
import { cx } from '@/lib/format'
import { t } from '@/i18n'
import { AccountsTab } from './AccountsTab'
import { AdvancedTab } from './AdvancedTab'
import { AppTab } from './AppTab'
import { PlaybackTab } from './PlaybackTab'
import { StorageTab } from './StorageTab'
import { UpdatesTab } from './UpdatesTab'

type TabId = 'accounts' | 'playback' | 'app' | 'storage' | 'updates' | 'advanced'

/** Labels stay in English here and are translated where shown. */
const TABS: { id: TabId; label: string; description: string; icon: LucideIcon }[] = [
  { id: 'accounts', label: 'Accounts', description: 'Connect Spotify and YouTube Music to bring in your own playlists and liked songs.', icon: Link2 },
  { id: 'playback', label: 'Playback', description: 'What plays next and how songs start and stop.', icon: Music2 },
  { id: 'app', label: 'App & window', description: 'How SpotiTube starts, closes and shows itself on your computer.', icon: AppWindow },
  { id: 'storage', label: 'Storage & privacy', description: 'What SpotiTube keeps on this computer, and clearing it.', icon: HardDrive },
  { id: 'updates', label: 'Updates', description: 'New versions of SpotiTube.', icon: ArrowDownToLine },
  { id: 'advanced', label: 'Advanced', description: 'Rarely needed options for troubleshooting playback.', icon: Wrench }
]

/** Settings, one topic per tab, so each page stays short enough to read at a glance. */
export function SettingsModal() {
  const open = useSettingsStore((s) => s.settingsOpen)
  const setOpen = useSettingsStore((s) => s.setSettingsOpen)
  const appInfo = useSettingsStore((s) => s.appInfo)
  const [tabId, setTabId] = useState<TabId>('accounts')
  const tab = TABS.find((item) => item.id === tabId) ?? TABS[0]

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title={t('Settings')}
      description={t('Accounts, playback and how the app behaves')}
      className="h-[min(780px,calc(100vh-48px))] max-w-4xl"
    >
      <div className="flex h-full min-h-0">
        <nav aria-label={t('Settings sections')} role="tablist" aria-orientation="vertical" className="flex w-52 shrink-0 flex-col gap-0.5 border-r border-white/6 p-3">
          {TABS.map((item) => {
            const Icon = item.icon
            const active = item.id === tabId
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTabId(item.id)}
                className={cx(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13.5px] font-medium transition-colors duration-150',
                  active ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/6 hover:text-zinc-100'
                )}
              >
                <Icon size={16} className={active ? 'text-spotify' : 'text-zinc-500'} />
                {t(item.label)}
              </button>
            )
          })}
          <p className="mt-auto px-3 pt-4 text-[11.5px] text-zinc-500">SpotiTube {appInfo ? `v${appInfo.version}` : ''}</p>
        </nav>

        <div role="tabpanel" aria-label={t(tab.label)} className="min-h-0 flex-1 overflow-y-auto px-7 py-6">
          <h3 className="text-[19px] font-semibold tracking-tight text-zinc-50">{t(tab.label)}</h3>
          <p className="mt-1 mb-6 text-[13.5px] leading-relaxed text-zinc-400">{t(tab.description)}</p>
          {tabId === 'accounts' && <AccountsTab />}
          {tabId === 'playback' && <PlaybackTab />}
          {tabId === 'app' && <AppTab />}
          {tabId === 'storage' && <StorageTab />}
          {tabId === 'updates' && <UpdatesTab />}
          {tabId === 'advanced' && <AdvancedTab />}
        </div>
      </div>
    </Modal>
  )
}

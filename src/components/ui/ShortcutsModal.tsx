import { Modal } from './Modal'
import { useSettingsStore } from '@/store/useSettingsStore'
import { t } from '@/i18n'

interface ShortcutRow {
  keys: string[]
  label: string
}

export function ShortcutsModal() {
  const open = useSettingsStore((s) => s.shortcutsOpen)
  const setOpen = useSettingsStore((s) => s.setShortcutsOpen)
  const isMac = useSettingsStore((s) => s.appInfo?.platform === 'darwin')
  const mod = isMac ? '⌘' : 'Ctrl'
  const alt = isMac ? '⌥' : 'Alt'

  const sections: { title: string; items: ShortcutRow[] }[] = [
    {
      title: t('Playback'),
      items: [
        { keys: ['Space'], label: t('Play / pause') },
        { keys: ['←', '→'], label: t('Seek −5 s / +5 s') },
        { keys: [`${mod}+←`, `${mod}+→`], label: t('Previous / next song') },
        { keys: ['↑', '↓'], label: t('Volume up / down') },
        { keys: ['M'], label: t('Mute') },
        { keys: ['H'], label: t('Like / unlike current song') },
        { keys: ['S'], label: t('Toggle shuffle') },
        { keys: ['R'], label: t('Cycle repeat') }
      ]
    },
    {
      title: t('Navigation & views'),
      items: [
        { keys: [`${mod}+F`], label: t('Find in playlist or open Search') },
        { keys: [`${alt}+←`], label: t('Go back (also mouse Back button)') },
        { keys: [`${mod}+E`], label: t('Show or hide the queue') },
        { keys: [`${mod}+L`], label: t('Now playing & lyrics') },
        { keys: [`${mod}+Shift+C`], label: t('Cozy mode on / off') },
        { keys: [`${mod}+Shift+M`], label: t('Mini player on / off') },
        { keys: [`${mod}+,`], label: t('Settings') },
        { keys: ['?'], label: t('Keyboard shortcuts') }
      ]
    }
  ]

  return (
    <Modal open={open} onClose={() => setOpen(false)} title={t('Keyboard shortcuts')} className="max-w-xl">
      <div className="space-y-6 px-6 py-5">
        {sections.map((section) => (
          <section key={section.title}>
            <h3 className="mb-2.5 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">{section.title}</h3>
            <ul className="divide-y divide-white/6 rounded-xl bg-white/[0.03] px-3 ring-1 ring-white/6">
              {section.items.map((row) => (
                <li key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
                  <span className="text-zinc-300">{row.label}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {row.keys.map((key) => (
                      <kbd
                        key={key}
                        className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11.5px] font-medium text-zinc-100 ring-1 ring-white/15"
                      >
                        {key}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  )
}

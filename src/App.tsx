import { lazy, Suspense, useEffect, useRef, useState, type RefObject } from 'react'
import type { DesktopPlatform } from '@core/ipc'
import { getEmbedPlayer } from './audio/YouTubeEmbedPlayer'
import { AnimatePresence } from 'framer-motion'
import { TitleBar } from './components/TitleBar'
import { Sidebar } from './components/layout/Sidebar'
import { AmbientGlow } from './components/layout/AmbientGlow'
import { LibraryView } from './components/library/LibraryView'
import { PlaylistView } from './components/library/PlaylistView'
import { SearchView } from './components/library/SearchView'
import { HistoryView } from './components/library/HistoryView'
import { DiscoverView } from './components/library/DiscoverView'
import { AlbumView } from './components/library/AlbumView'
import { ArtistView } from './components/library/ArtistView'
import { PlayerBar } from './components/player/PlayerBar'
import { EmbedMiniPlayer } from './components/player/EmbedMiniPlayer'
import { MiniPlayer } from './components/player/MiniPlayer'
import { QueuePanel } from './components/queue/QueuePanel'
import { Toasts } from './components/ui/Toasts'
import { ShortcutsModal } from './components/ui/ShortcutsModal'
import { ImportLinkModal } from './components/library/ImportLinkModal'
import { useAppBootstrap } from './hooks/useAppBootstrap'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { usePlaybackPersistence } from './hooks/usePlaybackPersistence'
import { usePresenceBridge } from './hooks/usePresenceBridge'
import { useTrackNotifications } from './hooks/useTrackNotifications'
import { useCozyScreenBridge } from './hooks/useCozyScreenBridge'
import { useLibraryStore } from './store/useLibraryStore'
import { useSettingsStore } from './store/useSettingsStore'
import { useRecapStore } from './store/useRecapStore'

// Views most sessions never open load on first use, keeping them out of the startup bundle.
const RadioView = lazy(() => import('./components/radio/RadioView').then((m) => ({ default: m.RadioView })))
const CozyView = lazy(() => import('./components/cozy/CozyView').then((m) => ({ default: m.CozyView })))
const SettingsModal = lazy(() => import('./components/settings/SettingsModal').then((m) => ({ default: m.SettingsModal })))
const NowPlayingView = lazy(() =>
  import('./components/nowplaying/NowPlayingView').then((m) => ({ default: m.NowPlayingView }))
)
const RecapView = lazy(() => import('./components/recap/RecapView').then((m) => ({ default: m.RecapView })))

export function App() {
  useAppBootstrap()
  useKeyboardShortcuts()
  usePlaybackPersistence()
  usePresenceBridge()
  useTrackNotifications()
  useCozyScreenBridge()

  const appInfo = useSettingsStore((s) => s.appInfo)
  const miniMode = useSettingsStore((s) => s.miniMode)
  const cozyMode = useSettingsStore((s) => s.cozyMode)
  const smoothFades = useSettingsStore((s) => s.settings?.smoothFades ?? true)
  const view = useLibraryStore((s) => s.view)
  const mainRef = useRef<HTMLElement>(null)

  // The main process owns the window, so its word on the mode is final.
  useEffect(() => window.electronAPI.window.onMiniChange((mini) => useSettingsStore.setState({ miniMode: mini })), [])

  useEffect(() => getEmbedPlayer().setFadesEnabled(smoothFades), [smoothFades])

  // Every navigation starts at the top of the new view.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [view])

  if (!appInfo) return <div className="h-full bg-base" />

  return (
    <div className="flex h-full flex-col bg-base">
      {/* One tree for both layouts: YouTube's player below must never remount (its iframe would reload). */}
      {miniMode ? (
        <MiniPlayer />
      ) : cozyMode ? (
        <Suspense fallback={<div className="h-full bg-base" />}>
          <CozyView />
        </Suspense>
      ) : (
        <FullLayout platform={appInfo.platform} mainRef={mainRef} />
      )}
      <EmbedMiniPlayer />
      <LazySettings />
      <ShortcutsModal />
      <ImportLinkModal />
      <Toasts />
    </div>
  )
}

function FullLayout({ platform, mainRef }: { platform: DesktopPlatform; mainRef: RefObject<HTMLElement | null> }) {
  const queueOpen = useSettingsStore((s) => s.queueOpen)
  const nowPlayingOpen = useSettingsStore((s) => s.nowPlayingOpen)
  const recapOpen = useRecapStore((s) => s.open)
  const view = useLibraryStore((s) => s.view)

  return (
    <>
      <TitleBar platform={platform} />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar />
        <main
          ref={mainRef}
          // Scroll anchoring would shift the page as library sections load in above the fold.
          className="relative isolate min-w-0 flex-1 overflow-y-auto bg-surface/40 [overflow-anchor:none]"
        >
          <AmbientGlow />
          {view.kind === 'library' && <LibraryView />}
          {view.kind === 'playlist' && <PlaylistView key={view.playlistId} playlistId={view.playlistId} />}
          {view.kind === 'search' && <SearchView />}
          {view.kind === 'history' && <HistoryView />}
          {view.kind === 'discover' && <DiscoverView />}
          {view.kind === 'radio' && (
            <Suspense fallback={null}>
              <RadioView />
            </Suspense>
          )}
          {view.kind === 'album' && <AlbumView key={JSON.stringify(view.ref)} albumRef={view.ref} />}
          {view.kind === 'artist' && <ArtistView key={JSON.stringify(view.ref)} artistRef={view.ref} />}
        </main>
        <AnimatePresence initial={false}>{queueOpen && <QueuePanel key="queue" />}</AnimatePresence>
        <Suspense fallback={null}>
          <AnimatePresence>{nowPlayingOpen && <NowPlayingView key="now-playing" />}</AnimatePresence>
        </Suspense>
        <Suspense fallback={null}>
          <AnimatePresence>{recapOpen && <RecapView key="recap" />}</AnimatePresence>
        </Suspense>
      </div>
      <PlayerBar />
    </>
  )
}

/** Settings load the first time they are opened, then stay mounted so the modal can animate closed. */
function LazySettings() {
  const open = useSettingsStore((s) => s.settingsOpen)
  const [loaded, setLoaded] = useState(open)
  if (open && !loaded) setLoaded(true)
  if (!loaded) return null
  return (
    <Suspense fallback={null}>
      <SettingsModal />
    </Suspense>
  )
}

import { BrowserWindow, powerSaveBlocker, screen, type Display } from 'electron'
import { join } from 'node:path'
import { is } from '@electron-toolkit/utils'
import { IpcChannels, type CozyDisplay, type CozyScreenCommand } from '@core/ipc'
import appIcon from '../../../build/icon.png?asset'
import { t } from '../i18n'

/**
 * Cozy mode on another screen: a frameless, fullscreen window on a TV or second
 * monitor, showing what the app's window plays. It plays nothing itself: the app's
 * window sends it the state, and its buttons are sent back as commands.
 */
let screenWindow: BrowserWindow | null = null
/** The app window that opened it, which plays the music and gets its commands. */
let owner: BrowserWindow | null = null
let shownOn: number | null = null
/** Keeps the TV from dimming or sleeping while it shows the cozy screen. */
let blocker: number | null = null

function alive(win: BrowserWindow | null): win is BrowserWindow {
  return win !== null && !win.isDestroyed() && !win.webContents.isDestroyed()
}

function notifyOwner(open: boolean): void {
  if (alive(owner)) owner.webContents.send(IpcChannels.cozyScreenChanged, open)
}

function labelOf(display: Display, index: number): string {
  return display.label?.trim() || t('Screen {n}', { n: index + 1 })
}

export function listDisplays(from: BrowserWindow | null): CozyDisplay[] {
  const here = from ? screen.getDisplayMatching(from.getBounds()).id : screen.getPrimaryDisplay().id
  const primary = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((display, index) => ({
    id: display.id,
    label: labelOf(display, index),
    width: Math.round(display.size.width * display.scaleFactor),
    height: Math.round(display.size.height * display.scaleFactor),
    primary: display.id === primary,
    current: display.id === here
  }))
}

function loadPage(win: BrowserWindow): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (is.dev && devUrl) void win.loadURL(`${devUrl}#cozy-screen`)
  else void win.loadFile(join(import.meta.dirname, '../renderer/index.html'), { hash: 'cozy-screen' })
}

/** Opens the cozy screen on `displayId`, or moves it there if it is already open. */
export function openCozyScreen(displayId: number, from: BrowserWindow | null): boolean {
  const display = screen.getAllDisplays().find((d) => d.id === displayId)
  if (!display) return false
  if (from) owner = from
  shownOn = display.id

  if (alive(screenWindow)) {
    // Fullscreen windows don't move: leave fullscreen, move, then fill the new screen.
    const win = screenWindow
    win.setFullScreen(false)
    win.setBounds(display.bounds)
    win.setFullScreen(true)
    win.focus()
    return true
  }

  const win = new BrowserWindow({
    ...display.bounds,
    frame: false,
    fullscreen: true,
    backgroundColor: '#000000',
    title: 'SpotiTube · Cozy',
    icon: appIcon,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // A TV in another room is never "focused", but it should keep animating.
      backgroundThrottling: false
    }
  })
  screenWindow = win
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.once('ready-to-show', () => {
    win.setBounds(display.bounds)
    win.setFullScreen(true)
    win.showInactive()
  })
  win.on('closed', () => {
    if (screenWindow === win) screenWindow = null
    shownOn = null
    if (blocker !== null && powerSaveBlocker.isStarted(blocker)) powerSaveBlocker.stop(blocker)
    blocker = null
    notifyOwner(false)
  })
  blocker = powerSaveBlocker.start('prevent-display-sleep')
  loadPage(win)
  notifyOwner(true)
  return true
}

export function closeCozyScreen(): void {
  if (alive(screenWindow)) screenWindow.close()
}

export function isCozyScreen(win: BrowserWindow | null): boolean {
  return win !== null && win === screenWindow
}

/** App window → cozy screen. */
export function sendStateToScreen(state: unknown): void {
  if (alive(screenWindow)) screenWindow.webContents.send(IpcChannels.cozyScreenState, state)
}

/** Cozy screen → app window. */
export function sendCommandToOwner(command: CozyScreenCommand): void {
  if (alive(owner)) owner.webContents.send(IpcChannels.cozyScreenCommand, command)
}

/** The cozy screen is listening: have the app window send everything again. */
export function screenReady(): void {
  notifyOwner(true)
}

/** Unplugging the TV (or ending Win+K casting) closes the cozy screen instead of moving it onto the PC. */
export function watchDisplays(): void {
  screen.on('display-removed', (_event, removed) => {
    if (removed.id === shownOn) closeCozyScreen()
  })
}

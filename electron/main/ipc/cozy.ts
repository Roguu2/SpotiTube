import { BrowserWindow, ipcMain } from 'electron'
import { IpcChannels, type CozyScreenCommand } from '@core/ipc'
import { clearCompanionImage, getCompanionImageUrl, pickCompanionImage } from '../services/companionImage'
import {
  closeCozyScreen,
  isCozyScreen,
  listDisplays,
  openCozyScreen,
  screenReady,
  sendCommandToOwner,
  sendStateToScreen,
  watchDisplays
} from '../services/cozyScreen'
import { handle, isTrustedSender } from './handle'

function isCozyScreenCommand(value: unknown): value is CozyScreenCommand {
  if (typeof value !== 'object' || value === null) return false
  const command = value as { type?: unknown; volume?: unknown }
  switch (command.type) {
    case 'toggle-play':
    case 'next':
    case 'previous':
    case 'toggle-mute':
      return true
    case 'volume':
      return typeof command.volume === 'number' && command.volume >= 0 && command.volume <= 1
    default:
      return false
  }
}

/** Cozy mode's own picture as its companion, and cozy mode on another screen. */
export function registerCozyIpc(): void {
  handle(IpcChannels.cozyGetCompanionImage, () => getCompanionImageUrl())
  handle(IpcChannels.cozyPickCompanionImage, () => pickCompanionImage())
  handle(IpcChannels.cozyClearCompanionImage, () => clearCompanionImage())

  ipcMain.handle(IpcChannels.cozyScreenGetDisplays, (event) => {
    if (!isTrustedSender(event)) return { ok: false, error: { code: 'FORBIDDEN', message: 'Untrusted IPC sender' } }
    return { ok: true, data: listDisplays(BrowserWindow.fromWebContents(event.sender)) }
  })
  ipcMain.handle(IpcChannels.cozyScreenOpen, (event, displayId: unknown) => {
    if (!isTrustedSender(event)) return { ok: false, error: { code: 'FORBIDDEN', message: 'Untrusted IPC sender' } }
    const from = BrowserWindow.fromWebContents(event.sender)
    // Only the app window opens it; the cozy screen can't make itself its own owner.
    if (typeof displayId !== 'number' || isCozyScreen(from)) return { ok: true, data: false }
    return { ok: true, data: openCozyScreen(displayId, from) }
  })
  handle(IpcChannels.cozyScreenClose, () => closeCozyScreen())

  ipcMain.on(IpcChannels.cozyScreenPushState, (event, state: unknown) => {
    if (!isTrustedSender(event) || isCozyScreen(BrowserWindow.fromWebContents(event.sender))) return
    if (typeof state === 'object' && state !== null) sendStateToScreen(state)
  })
  ipcMain.on(IpcChannels.cozyScreenReady, (event) => {
    if (isTrustedSender(event) && isCozyScreen(BrowserWindow.fromWebContents(event.sender))) screenReady()
  })
  ipcMain.on(IpcChannels.cozyScreenCommand, (event, command: unknown) => {
    if (!isTrustedSender(event) || !isCozyScreen(BrowserWindow.fromWebContents(event.sender))) return
    if (isCozyScreenCommand(command)) sendCommandToOwner(command)
  })
  watchDisplays()
}

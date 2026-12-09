import { app, BrowserWindow, dialog } from 'electron'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { IpcChannels, type CaptureRect } from '@core/ipc'
import { getRecap, getRecapYears, recordListening } from '../services/yearStats'
import { handle, requireString } from './handle'
import { t } from '../i18n'

function requireRect(value: unknown): CaptureRect {
  const rect = value as CaptureRect | null
  const valid = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n < 20_000
  if (!rect || !valid(rect.x) || !valid(rect.y) || !valid(rect.width) || !valid(rect.height) || rect.width < 1 || rect.height < 1) {
    throw new TypeError('Invalid capture area')
  }
  return { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }
}

/** Saves part of the window as a PNG wherever the user picks. */
async function saveImage(rect: CaptureRect, fileName: string): Promise<string | null> {
  const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
  if (!window) throw new Error('No window to capture')
  const image = await window.webContents.capturePage(rect)
  const safeName = `${fileName.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'SpotiTube Recap'}.png`
  const result = await dialog.showSaveDialog(window, {
    title: t('Save your Recap'),
    defaultPath: join(app.getPath('pictures'), safeName),
    filters: [{ name: t('PNG image'), extensions: ['png'] }]
  })
  if (result.canceled || !result.filePath) return null
  await writeFile(result.filePath, image.toPNG())
  return result.filePath
}

/** The end-of-year Recap: listening tallies per year, and saving its summary card. */
export function registerStatsIpc(): void {
  handle(IpcChannels.statsRecord, (entries: unknown) => recordListening(entries))
  handle(IpcChannels.statsGetRecap, (year: unknown) => getRecap(year))
  handle(IpcChannels.statsGetYears, () => getRecapYears())
  handle(IpcChannels.statsSaveImage, (rect: unknown, fileName: unknown) => saveImage(requireRect(rect), requireString(fileName, 'fileName')))
}

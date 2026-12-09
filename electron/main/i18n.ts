import { app } from 'electron'
import { resolveLanguage, translator } from '@core/i18n'
import { getSettings } from './services/store'

/** Main-process texts (tray, notifications, dialogs, errors shown in the app), in the language picked in Settings. */
export const { t, tn } = translator(() => resolveLanguage(getSettings().language, app.getLocale()))

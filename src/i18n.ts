import { isLanguageChoice, resolveLanguage, translator, type Language, type LanguageChoice } from '@core/i18n'
import { readStorage, writeStorage } from '@/lib/util'

const KEY = 'spotitube.language'

/** What was picked in Settings ('auto' follows the system). */
export function languageChoice(): LanguageChoice {
  const stored = readStorage(KEY)
  return isLanguageChoice(stored) ? stored : 'auto'
}

/** The language this window shows; fixed until the window reloads. */
export const language: Language = resolveLanguage(languageChoice(), navigator.language)

/** For dates and numbers: the app's language, not just the system's. */
export const locale: string | undefined = language === 'pl' ? 'pl-PL' : undefined

export const { t, tn } = translator(() => language)

/** Switches the language: the main process learns it too (tray, notifications), then the window reloads. */
export async function setLanguageChoice(choice: LanguageChoice): Promise<void> {
  writeStorage(KEY, choice)
  try {
    await window.electronAPI.settings.update({ language: choice })
  } finally {
    window.location.reload()
  }
}

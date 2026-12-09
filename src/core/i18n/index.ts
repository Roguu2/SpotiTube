import { pl } from './pl'

/** Languages SpotiTube speaks. English strings are the keys; other languages map them. */
export type Language = 'en' | 'pl'
/** What the person picked; 'auto' follows the system's language. */
export type LanguageChoice = 'auto' | Language

export function isLanguageChoice(value: unknown): value is LanguageChoice {
  return value === 'auto' || value === 'en' || value === 'pl'
}

export function resolveLanguage(choice: LanguageChoice | null | undefined, systemLocale: string): Language {
  if (choice === 'en' || choice === 'pl') return choice
  return systemLocale.toLowerCase().startsWith('pl') ? 'pl' : 'en'
}

/** One language's strings: plain texts by their English text, and plural forms by the English plural. */
export interface Dictionary {
  text: Record<string, string>
  /** English plural form (e.g. '{n} songs') → [one, few, many] (1 utwór, 2 utwory, 5 utworów). */
  plural: Record<string, [string, string, string]>
}

export type Vars = Record<string, string | number>

function fill(text: string, vars?: Vars): string {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match))
}

/** Polish plural form index: 1 → one, 2–4 (not 12–14) → few, else many. */
function polishForm(n: number): 0 | 1 | 2 {
  const abs = Math.abs(n)
  if (abs === 1) return 0
  const tens = abs % 100
  const units = abs % 10
  return units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? 1 : 2
}

const DICTIONARIES: Record<Exclude<Language, 'en'>, Dictionary> = { pl }

export interface Translator {
  /** The text in the current language; `{name}` placeholders are filled from `vars`. */
  t(text: string, vars?: Vars): string
  /** A count with its noun: `tn(3, '{n} song', '{n} songs')` → "3 songs" / "3 utwory". */
  tn(n: number, one: string, other: string, vars?: Vars): string
}

export function translator(language: () => Language): Translator {
  return {
    t(text, vars) {
      const lang = language()
      return fill(lang === 'en' ? text : (DICTIONARIES[lang].text[text] ?? text), vars)
    },
    tn(n, one, other, vars) {
      const lang = language()
      const forms = lang === 'en' ? undefined : DICTIONARIES[lang].plural[other]
      const text = forms ? forms[polishForm(n)] : n === 1 ? one : other
      return fill(text, { n, ...vars })
    }
  }
}

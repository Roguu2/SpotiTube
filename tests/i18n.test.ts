import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveLanguage, translator } from '@core/i18n'
import { pl } from '@core/i18n/pl'

function walkTs(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) walkTs(full, out)
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full)
  }
  return out
}

describe('i18n', () => {
  it('resolves language choice against system locale', () => {
    expect(resolveLanguage('en', 'pl-PL')).toBe('en')
    expect(resolveLanguage('pl', 'en-US')).toBe('pl')
    expect(resolveLanguage('auto', 'pl-PL')).toBe('pl')
    expect(resolveLanguage('auto', 'en-GB')).toBe('en')
  })

  it('formats Polish plural forms accurately (one / few / many)', () => {
    const tr = translator(() => 'pl')
    expect(tr.tn(1, '{n} track plays next', '{n} tracks play next')).toBe('1 utwór zagra jako następny')
    expect(tr.tn(2, '{n} track plays next', '{n} tracks play next')).toBe('2 utwory zagrają jako następne')
    expect(tr.tn(5, '{n} track plays next', '{n} tracks play next')).toBe('5 utworów zagra jako następne')
    expect(tr.tn(12, '{n} track plays next', '{n} tracks play next')).toBe('12 utworów zagra jako następne')
    expect(tr.tn(22, '{n} track plays next', '{n} tracks play next')).toBe('22 utwory zagrają jako następne')
  })

  it('interpolates variables and falls back to English when language is en', () => {
    const en = translator(() => 'en')
    expect(en.t('Screen {n}', { n: 2 })).toBe('Screen 2')
    const plTr = translator(() => 'pl')
    expect(plTr.t('Screen {n}', { n: 2 })).toBe('Ekran 2')
  })

  it('has a Polish translation for every static t(...) and tn(...) call in src/ and electron/', () => {
    const files = [...walkTs('src'), ...walkTs('electron')].filter((f) => !f.includes(`${join('core', 'i18n')}`))
    const missingText = new Set<string>()
    const missingPlural = new Set<string>()

    // Matches string literals passed directly as the first argument to t(...)
    const tCall = /\bt\(\s*(?:'((?:\\'|[^'])*)'|"((?:\\"|[^"])*)")/g
    // Matches the 3rd argument (English plural key) of tn(count, 'one', 'other')
    const tnCall = /\btn\(\s*[^,]+,\s*(?:'(?:\\'|[^'])*'|"(?:\\"|[^"])*")\s*,\s*(?:'((?:\\'|[^'])*)'|"((?:\\"|[^"])*)")/g

    const unescape = (s: string): string => s.replace(/\\(['"\\])/g, '$1')

    for (const file of files) {
      const content = readFileSync(file, 'utf8')
      for (const match of content.matchAll(tCall)) {
        const key = unescape(match[1] ?? match[2] ?? '')
        if (key && !(key in pl.text)) missingText.add(`${key} (${file})`)
      }
      for (const match of content.matchAll(tnCall)) {
        const key = unescape(match[1] ?? match[2] ?? '')
        if (key && !(key in pl.plural)) missingPlural.add(`${key} (${file})`)
      }
    }

    expect([...missingText]).toEqual([])
    expect([...missingPlural]).toEqual([])
  })
})

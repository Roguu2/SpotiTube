import vm from 'node:vm'
import { join } from 'node:path'
import { app } from 'electron'
import type { Innertube, UniversalCache } from 'youtubei.js'
import { timedFetch } from './http'
import { getSecret, setSecret } from './store'
import { t } from '../i18n'

type Youtubei = typeof import('youtubei.js')

let youtubei: Promise<Youtubei> | null = null
let loadedYoutubei: Youtubei | null = null

/**
 * youtubei.js takes over a second to import, so it is loaded on first use
 * (the first session) instead of before the window can open.
 */
export function loadYoutubei(): Promise<Youtubei> {
  youtubei ??= import('youtubei.js')
    .then((module) => {
      // youtubei.js needs a JavaScript evaluator to run YouTube's signature/n-param
      // deciphering functions. Run them in an isolated V8 context with no access to
      // Node globals and a hard timeout, rather than `new Function` in the main realm.
      module.Platform.shim.eval = (data, env) => {
        const exports: string[] = []
        if (env.n) exports.push(`n: exportedVars.nFunction(${JSON.stringify(env.n)})`)
        if (env.sig) exports.push(`sig: exportedVars.sigFunction(${JSON.stringify(env.sig)})`)
        const script = `(() => {
${data.output}
return { ${exports.join(', ')} }
})()`
        return vm.runInNewContext(script, Object.create(null), { timeout: 3_000 }) as Record<string, string>
      }
      // The parser logs every unknown renderer it meets; keep stdout clean in production.
      module.Log.setLevel(app.isPackaged ? module.Log.Level.NONE : module.Log.Level.ERROR)
      loadedYoutubei = module
      return module
    })
    .catch((error: unknown) => {
      youtubei = null
      throw error
    })
  return youtubei
}

/**
 * youtubei.js's node classes, for parsing responses. Every response comes from a
 * session, and making one loads the module, so by then it is always there.
 */
export function ytNodes(): Youtubei['YTNodes'] {
  if (!loadedYoutubei) throw new Error('youtubei.js is not loaded yet')
  return loadedYoutubei.YTNodes
}

/**
 * Owns the InnerTube sessions. An anonymous session handles search and stream
 * extraction (the mobile/TV stream clients reject web cookies); an optional
 * cookie-authenticated session reads the user's YouTube Music library.
 */
export class YouTubeClient {
  private anonymous: Promise<Innertube> | null = null
  private issued: Promise<Innertube> | null = null
  private authenticated: Promise<Innertube> | null = null
  private cookie: string | null = getSecret('ytmusicCookie')
  private cache: UniversalCache | null = null

  hasCookie(): boolean {
    return this.cookie !== null
  }

  /** The on-disk player cache shared by the sessions, made once the module is loaded. */
  private cacheOf(module: Youtubei): UniversalCache {
    this.cache ??= new module.UniversalCache(true, join(app.getPath('userData'), 'yt-cache'))
    return this.cache
  }

  getAnonymous(): Promise<Innertube> {
    this.anonymous ??= loadYoutubei()
      .then((module) =>
        module.Innertube.create({
          cache: this.cacheOf(module),
          retrieve_player: true,
          generate_session_locally: true,
          fetch: timedFetch(20_000),
          // The computer's country, so charts, search and Discover lean local (e.g. Polish hip-hop in Poland).
          location: app.getLocaleCountryCode() || undefined
        })
      )
      .catch((error: unknown) => {
        this.anonymous = null
        throw error
      })
    return this.anonymous
  }

  /**
   * An anonymous session whose visitor id YouTube issued, for pages that refuse a locally
   * generated one: artist pages load through it, because a plain channel's full upload list
   * ("Videos → More") answers "This user doesn't have any public YouTube Music content"
   * otherwise. Made on first use.
   */
  getIssuedSession(): Promise<Innertube> {
    this.issued ??= loadYoutubei()
      .then((module) =>
        module.Innertube.create({
          retrieve_player: false,
          fetch: timedFetch(20_000),
          location: app.getLocaleCountryCode() || undefined
        })
      )
      .catch((error: unknown) => {
        this.issued = null
        throw error
      })
    return this.issued
  }

  getAuthenticated(): Promise<Innertube> {
    if (!this.cookie) return Promise.reject(new Error('YouTube Music is not connected'))
    this.authenticated ??= this.createAuthenticated(this.cookie).catch((error: unknown) => {
      this.authenticated = null
      throw error
    })
    return this.authenticated
  }

  /** Drops the cached authenticated session so the next request builds a fresh one (keeps the cookie). */
  resetAuthenticated(): void {
    this.authenticated = null
  }

  /** Drops all cached InnerTube sessions (e.g. after system sleep/wake) while keeping credentials. */
  resetSessions(): void {
    this.anonymous = null
    this.issued = null
    this.authenticated = null
  }

  /** Validates a browser cookie header, persists it and returns the account name. */
  async connect(cookie: string): Promise<string> {
    const normalized = normalizeCookie(cookie)
    const session = await this.createAuthenticated(normalized)
    const name = await accountName(session)
    this.cookie = normalized
    this.authenticated = Promise.resolve(session)
    setSecret('ytmusicCookie', normalized)
    return name
  }

  disconnect(): void {
    this.cookie = null
    this.authenticated = null
    setSecret('ytmusicCookie', null)
  }

  private async createAuthenticated(cookie: string): Promise<Innertube> {
    const module = await loadYoutubei()
    const session = await module.Innertube.create({
      cookie,
      cache: this.cacheOf(module),
      retrieve_player: false,
      fetch: timedFetch(20_000)
    })
    if (!session.session.logged_in) {
      throw new Error(t('YouTube did not accept the cookie — copy it again from a signed-in music.youtube.com tab'))
    }
    return session
  }
}

/** Accepts either a raw `Cookie:` header value or a full "Cookie: ..." line. */
function normalizeCookie(input: string): string {
  const value = input
    .trim()
    .replace(/^cookie:\s*/i, '')
    .replace(/\s*\n\s*/g, ' ')
  if (!/(?:^|;\s*)(?:__Secure-3PAPISID|SAPISID)=/.test(value)) {
    throw new Error(t('Cookie must contain SAPISID / __Secure-3PAPISID from a signed-in music.youtube.com session'))
  }
  return value
}

async function accountName(session: Innertube): Promise<string> {
  try {
    const info = await session.account.getInfo()
    const item = info.contents?.contents.firstOfType(ytNodes().AccountItem)
    const name = item?.account_name.toString()
    if (name) return name
  } catch {
    // Brand accounts and some regions do not expose the account menu; the session is still valid.
  }
  return 'YouTube Music account'
}

/** Picks the largest thumbnail and asks Google's image CDN for a crisp square render. */
export function bestThumbnail(thumbnails: { url: string; width: number }[] | undefined, size = 544): string | undefined {
  if (!thumbnails?.length) return undefined
  const best = thumbnails.reduce((a, b) => (b.width > a.width ? b : a))
  return best.url.replace(/=w\d+-h\d+(-[a-z0-9-]+)?$/i, `=w${size}-h${size}-l90-rj`)
}

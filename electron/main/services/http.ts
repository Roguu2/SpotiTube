import { Agent, setGlobalDispatcher } from 'undici'

/**
 * YouTube can answer with more than 16 KB of response headers (Node's default limit),
 * so every `fetch` goes through this dispatcher. Bounded socket/header/body timeouts
 * also stop half-open connections left over from sleep/wake from hanging for 5 minutes.
 */
const MAX_RESPONSE_HEADER_BYTES = 256 * 1024
const CONNECT_TIMEOUT_MS = 10_000
const HEADERS_TIMEOUT_MS = 15_000
const BODY_TIMEOUT_MS = 20_000

let currentAgent: Agent | null = null

/** Installs a fresh HTTP connection pool, dropping any dead sockets left after sleep/wake. */
export function resetHttpDispatcher(): void {
  const previous = currentAgent
  currentAgent = new Agent({
    maxHeaderSize: MAX_RESPONSE_HEADER_BYTES,
    connectTimeout: CONNECT_TIMEOUT_MS,
    headersTimeout: HEADERS_TIMEOUT_MS,
    bodyTimeout: BODY_TIMEOUT_MS
  })
  setGlobalDispatcher(currentAgent)
  if (previous) void previous.close().catch(() => undefined)
}

/**
 * Wraps `fetch` with a default timeout (used by libraries like youtubei.js that
 * don't set one themselves, so a dead socket cannot hang library loading forever).
 */
export function timedFetch(timeoutMs = 20_000): typeof fetch {
  return (input, init) => {
    const timeout = AbortSignal.timeout(timeoutMs)
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
    return fetch(input, { ...init, signal })
  }
}

/** Rejects if `promise` does not settle within `ms`, preventing hung providers from stalling the UI. */
export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly url: string,
    readonly body: string
  ) {
    super(`HTTP ${status} for ${new URL(url).pathname}${body ? `: ${body.slice(0, 200)}` : ''}`)
    this.name = 'HttpError'
  }
}

export interface FetchJsonOptions extends Omit<RequestInit, 'signal'> {
  timeoutMs?: number
  /** Retries for transient network errors, 429 and 5xx responses, honouring Retry-After. */
  retries?: number
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** True for transient network/socket/timeout errors (not HTTP 4xx application errors). */
export function isTransientNetworkError(error: unknown): boolean {
  if (error instanceof HttpError) return error.status === 429 || error.status >= 500
  if (!(error instanceof Error)) return false
  if (error.name === 'TimeoutError' || error.name === 'AbortError') return true
  const msg = error.message.toLowerCase()
  return (
    msg.includes('fetch failed') ||
    msg.includes('network') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('econnreset') ||
    msg.includes('econnrefused') ||
    msg.includes('enotfound') ||
    msg.includes('etimedout') ||
    msg.includes('ehostunreach') ||
    msg.includes('enetunreach') ||
    msg.includes('socket')
  )
}

export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  const { timeoutMs = 15_000, retries = 2, ...init } = options

  for (let attempt = 0; ; attempt++) {
    let response: Response
    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) })
    } catch (error) {
      if (attempt < retries && isTransientNetworkError(error)) {
        await sleep(500 * 2 ** attempt)
        continue
      }
      throw error
    }

    if (response.ok) {
      if (response.status === 204) return undefined as T
      return (await response.json()) as T
    }

    const retryable = response.status === 429 || response.status >= 500
    if (retryable && attempt < retries) {
      const retryAfter = Number(response.headers.get('retry-after'))
      // Cap Retry-After so a huge rate-limit header doesn't hang the library loader for minutes.
      const delayMs = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 10_000) : 500 * 2 ** attempt
      await sleep(delayMs)
      continue
    }

    throw new HttpError(response.status, url, await response.text().catch(() => ''))
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

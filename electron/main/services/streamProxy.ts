import { createServer, request as httpRequest, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { BlockList, isIP, isIPv4, type AddressInfo, type LookupFunction } from 'node:net'
import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { cleanStreamTitle } from './streamTitle'
import { renderSynthPreview } from './synth'
import { errorMessage } from './http'
import { t } from '../i18n'

/** googlevideo throttles large single requests; fetch upstream in bounded slices. */
const UPSTREAM_CHUNK = 1024 * 1024
const MAX_STREAMS = 256
const MAX_SYNTH_CACHE = 4
const SYNTH_SCHEME = 'synth:'
const SLICE_TIMEOUT_MS = 20_000
/** A live station that sends nothing for this long has dropped. */
const LIVE_IDLE_TIMEOUT_MS = 20_000
const LIVE_MAX_REDIRECTS = 5
/** Playlist files (.pls/.m3u) are tiny; anything bigger is not one. */
const MAX_PLAYLIST_BYTES = 64 * 1024
const LIVE_USER_AGENT = 'SpotiTube (https://github.com/Roguu2/SpotiTube)'

/** Produces the upstream URL; `force` means the previous URL was rejected and must be replaced. */
export type UpstreamResolver = (force: boolean) => Promise<string>

interface StreamEntry {
  key: string
  resolve: UpstreamResolver
  upstream?: string
  meta?: { size: number; type: string }
  /** A live radio stream: endless, no byte ranges; song titles arrive in-band (ICY). */
  live?: { onTitle: (title: string) => void }
}

class UpstreamRejected extends Error {
  constructor(readonly status: number) {
    super(`upstream responded ${status}`)
  }
}

/**
 * The song from `StreamTitle='…';` in an ICY metadata block, tidied into
 * "Artist - Song" ('' when it isn't a song); null when the block has no title.
 */
function parseStreamTitle(block: Buffer): string | null {
  let text = block.toString('utf8')
  // Older stations send Latin-1, which isn't valid UTF-8.
  if (text.includes('�')) text = block.toString('latin1')
  const match = /StreamTitle='(.*?)';/s.exec(text)
  // Metadata blocks are at most 4 KB; iHeart-style titles run long with attributes.
  return match ? cleanStreamTitle(match[1].slice(0, 4080)) : null
}

/**
 * Splits an ICY stream into audio and metadata: every `metaint` bytes of audio
 * are followed by a length byte (×16) and that many bytes of metadata.
 */
export function icyDemuxer(metaint: number, onTitle: (title: string) => void): (chunk: Buffer) => Buffer[] {
  let audioLeft = metaint
  let lengthNext = false
  let metaLeft = 0
  let meta: Buffer[] = []
  return (chunk) => {
    const audio: Buffer[] = []
    let i = 0
    while (i < chunk.length) {
      if (audioLeft > 0) {
        const n = Math.min(audioLeft, chunk.length - i)
        audio.push(chunk.subarray(i, i + n))
        i += n
        audioLeft -= n
        lengthNext = audioLeft === 0
      } else if (lengthNext) {
        metaLeft = chunk[i++] * 16
        lengthNext = false
        meta = []
        if (metaLeft === 0) audioLeft = metaint
      } else {
        const n = Math.min(metaLeft, chunk.length - i)
        meta.push(chunk.subarray(i, i + n))
        i += n
        metaLeft -= n
        if (metaLeft === 0) {
          const title = parseStreamTitle(Buffer.concat(meta))
          if (title !== null) onTitle(title)
          audioLeft = metaint
        }
      }
    }
    return audio
  }
}

const LOCAL_NETWORK_REFUSED = "This station points at an address on your own network, which SpotiTube won't connect to"

/**
 * Addresses a radio station has no business reaching: this computer, the local
 * network (routers, printers, NAS), link-local and carrier-grade NAT ranges.
 * Station addresses, their redirects and playlist entries come from a public,
 * community-edited directory, so they're checked against this before connecting.
 */
const PRIVATE_RANGES = (() => {
  const list = new BlockList()
  for (const [network, prefix] of [
    ['0.0.0.0', 8],
    ['10.0.0.0', 8],
    ['100.64.0.0', 10],
    ['127.0.0.0', 8],
    ['169.254.0.0', 16],
    ['172.16.0.0', 12],
    ['192.168.0.0', 16],
    ['224.0.0.0', 3]
  ] as const)
    list.addSubnet(network, prefix, 'ipv4')
  for (const [network, prefix] of [
    ['::', 127],
    ['fc00::', 7],
    ['fe80::', 10],
    ['ff00::', 8]
  ] as const)
    list.addSubnet(network, prefix, 'ipv6')
  return list
})()

export function isPrivateAddress(address: string): boolean {
  // IPv4 written as IPv6 (::ffff:192.168.1.1) is the IPv4 address.
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1]
  if (mapped) return PRIVATE_RANGES.check(mapped, 'ipv4')
  return PRIVATE_RANGES.check(address, isIPv4(address) ? 'ipv4' : 'ipv6')
}

/** DNS lookup that refuses names resolving only to private addresses (and drops those that do). */
const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses: LookupAddress[]) => {
    if (error) {
      callback(error, '', 0)
      return
    }
    const allowed = addresses.filter((entry) => !isPrivateAddress(entry.address))
    if (!allowed.length) {
      callback(Object.assign(new Error(t(LOCAL_NETWORK_REFUSED)), { code: 'EPRIVATE' }), '', 0)
      return
    }
    if (options.all) (callback as unknown as (error: null, addresses: LookupAddress[]) => void)(null, allowed)
    else callback(null, allowed[0].address, allowed[0].family)
  })
}

/** Connects to a station, following redirects; resolves once it answers 200. */
function openLive(url: string, signal: AbortSignal, redirects = 0): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const target = new URL(url)
    if (target.protocol !== 'http:' && target.protocol !== 'https:') {
      reject(new Error(t('Unsupported stream address')))
      return
    }
    // A literal IP skips DNS (and so publicOnlyLookup); check it here.
    const literal = target.hostname.replace(/^\[|\]$/g, '')
    if (isIP(literal) && isPrivateAddress(literal)) {
      reject(new Error(t(LOCAL_NETWORK_REFUSED)))
      return
    }
    const request = (target.protocol === 'https:' ? httpsRequest : httpRequest)(
      target,
      {
        headers: { 'Icy-MetaData': '1', 'User-Agent': LIVE_USER_AGENT, Accept: '*/*' },
        signal,
        lookup: publicOnlyLookup,
        timeout: LIVE_IDLE_TIMEOUT_MS
      },
      (response) => {
        const status = response.statusCode ?? 0
        const location = response.headers.location
        if (status >= 300 && status < 400 && location) {
          response.resume()
          if (redirects >= LIVE_MAX_REDIRECTS) reject(new Error(t('The station redirects too many times')))
          else resolve(openLive(new URL(location, target).toString(), signal, redirects + 1))
          return
        }
        if (status !== 200) {
          response.resume()
          reject(new Error(t('The station answered HTTP {status}', { status })))
          return
        }
        resolve(response)
      }
    )
    request.on('timeout', () => request.destroy(new Error(t("The station isn't sending anything"))))
    request.on('error', reject)
    request.end()
  })
}

async function readSmall(response: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of response as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > MAX_PLAYLIST_BYTES) break
    chunks.push(chunk)
  }
  response.destroy()
  return Buffer.concat(chunks).toString('utf8')
}

/** Some stations hand out a .pls/.m3u playlist that points at the actual stream. */
function isPlaylist(type: string, url: string): boolean {
  return /mpegurl|scpls|x-pls|^text\//i.test(type) || /\.(m3u|pls)(\?|$)/i.test(url)
}

/** Opens a station's audio, unwrapping one level of playlist. */
async function openStation(url: string, signal: AbortSignal): Promise<IncomingMessage> {
  const response = await openLive(url, signal)
  const type = response.headers['content-type'] ?? ''
  if (!isPlaylist(type, url)) return response
  const text = await readSmall(response)
  if (text.includes('#EXT-X-')) throw new Error(t('This station only streams in HLS, which SpotiTube cannot play'))
  const inner = /^(?:File\d+=)?\s*(https?:\/\/\S+)/im.exec(text)?.[1]
  if (!inner) throw new Error(t("The station's playlist has no stream in it"))
  return openLive(inner, signal)
}

/** Chromium's names for what stations call their audio. */
function liveContentType(type: string | undefined): string {
  const base = (type ?? '').split(';')[0].trim().toLowerCase()
  if (base === 'audio/aacp' || base === 'audio/aac' || base === 'audio/x-aac') return 'audio/aac'
  if (base === 'application/ogg' || base === 'audio/ogg') return 'audio/ogg'
  if (base.startsWith('audio/')) return base
  return 'audio/mpeg'
}

export function parseRange(header: string | undefined, size: number): { start: number; end: number } | null | 'invalid' {
  if (!header) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match || (!match[1] && !match[2])) return 'invalid'
  let start: number
  let end: number
  if (!match[1]) {
    // Suffix range: last N bytes.
    start = Math.max(0, size - Number(match[2]))
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  }
  if (start >= size || start > end) return 'invalid'
  return { start, end }
}

/**
 * Loopback HTTP server that serves registered streams to the renderer with
 * permissive CORS headers and byte-range support. This lets an <audio> element
 * feed a Web Audio graph without cross-origin taint, and hides upstream URL
 * expiry: rejected URLs are re-resolved transparently mid-playback.
 */
export class StreamProxy {
  /** Called when the upstream keeps refusing a stream after a fresh URL was resolved. */
  onUpstreamBlocked: (() => void) | null = null
  private server: Server | null = null
  private port = 0
  private readonly entries = new Map<string, StreamEntry>()
  private readonly tokensByKey = new Map<string, string>()
  private readonly synthCache = new Map<string, Buffer>()

  async start(): Promise<void> {
    if (this.server) return
    const server = createServer((req, res) => {
      this.handle(req, res).catch((error: unknown) => {
        if (!res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'text/plain', ...this.corsHeaders() })
          res.end(errorMessage(error))
        } else {
          res.destroy()
        }
      })
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    this.port = (server.address() as AddressInfo).port
    this.server = server
  }

  stop(): void {
    this.server?.close()
    this.server?.closeAllConnections()
    this.server = null
  }

  getPort(): number {
    return this.port
  }

  /** Registers (or replaces) the stream for `key` and returns its local URL. */
  register(key: string, resolve: UpstreamResolver, initialUpstream?: string): string {
    if (!this.server) throw new Error('Stream proxy is not running')

    const previous = this.tokensByKey.get(key)
    if (previous) this.entries.delete(previous)

    if (this.entries.size >= MAX_STREAMS) {
      const oldest = this.entries.keys().next().value
      if (oldest !== undefined) {
        this.tokensByKey.delete(this.entries.get(oldest)?.key ?? '')
        this.entries.delete(oldest)
      }
    }

    const token = randomUUID()
    this.entries.set(token, { key, resolve, upstream: initialUpstream })
    this.tokensByKey.set(key, token)
    return `http://127.0.0.1:${this.port}/stream/${token}`
  }

  /**
   * Registers a live radio stream. Its address is resolved again on every
   * connection (stations move), and song titles from the stream go to `onTitle`.
   */
  registerLive(key: string, resolve: () => Promise<string>, onTitle: (title: string) => void): string {
    const url = this.register(key, () => resolve())
    const entry = this.entries.get(this.tokensByKey.get(key) ?? '')
    if (entry) entry.live = { onTitle }
    return url
  }

  private corsHeaders(): Record<string, string> {
    return {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Range',
      'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges'
    }
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // Reject DNS-rebinding attempts: only our exact loopback origin is valid.
    if (req.headers.host !== `127.0.0.1:${this.port}`) {
      res.writeHead(403).end()
      return
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, this.corsHeaders()).end()
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, this.corsHeaders()).end()
      return
    }

    const match = /^\/stream\/([0-9a-f-]{36})$/.exec(new URL(req.url ?? '/', 'http://127.0.0.1').pathname)
    const entry = match ? this.entries.get(match[1]) : undefined
    if (!entry) {
      res.writeHead(404, this.corsHeaders()).end()
      return
    }

    if (entry.live) {
      await this.serveLive(req, res, entry, entry.live.onTitle)
      return
    }
    entry.upstream ??= await entry.resolve(false)
    if (entry.upstream.startsWith(SYNTH_SCHEME)) {
      this.serveBuffer(req, res, this.synth(entry.upstream.slice(SYNTH_SCHEME.length)), 'audio/wav')
      return
    }
    await this.serveRemote(req, res, entry)
  }

  /** Relays a station as one endless response, with its ICY metadata taken out of the audio. */
  private async serveLive(req: IncomingMessage, res: ServerResponse, entry: StreamEntry, onTitle: (title: string) => void): Promise<void> {
    const abort = new AbortController()
    res.on('close', () => abort.abort())
    const upstream = await openStation(await entry.resolve(false), abort.signal)
    if (abort.signal.aborted) {
      upstream.destroy()
      return
    }
    res.writeHead(200, {
      'Content-Type': liveContentType(upstream.headers['content-type']),
      'Cache-Control': 'no-store',
      ...this.corsHeaders()
    })
    if (req.method === 'HEAD') {
      upstream.destroy()
      res.end()
      return
    }

    const metaint = Number(upstream.headers['icy-metaint'])
    const demux = metaint > 0 ? icyDemuxer(metaint, onTitle) : (chunk: Buffer) => [chunk]
    try {
      for await (const chunk of upstream as AsyncIterable<Buffer>) {
        if (abort.signal.aborted) break
        for (const audio of demux(chunk)) {
          if (!res.write(audio)) await once(res, 'drain', { signal: abort.signal }).catch(() => undefined)
        }
      }
    } catch {
      // The station dropped; ending the response lets the player reconnect.
    } finally {
      upstream.destroy()
      res.end()
    }
  }

  private synth(seed: string): Buffer {
    let buffer = this.synthCache.get(seed)
    if (!buffer) {
      buffer = renderSynthPreview(seed)
      if (this.synthCache.size >= MAX_SYNTH_CACHE) {
        const oldest = this.synthCache.keys().next().value
        if (oldest !== undefined) this.synthCache.delete(oldest)
      }
      this.synthCache.set(seed, buffer)
    }
    return buffer
  }

  private serveBuffer(req: IncomingMessage, res: ServerResponse, data: Buffer, type: string): void {
    const range = parseRange(req.headers.range, data.length)
    if (range === 'invalid') {
      res.writeHead(416, { 'Content-Range': `bytes */${data.length}`, ...this.corsHeaders() }).end()
      return
    }
    const { start, end } = range ?? { start: 0, end: data.length - 1 }
    res.writeHead(range ? 206 : 200, {
      'Content-Type': type,
      'Content-Length': end - start + 1,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
      ...(range ? { 'Content-Range': `bytes ${start}-${end}/${data.length}` } : {}),
      ...this.corsHeaders()
    })
    if (req.method === 'HEAD') res.end()
    else res.end(data.subarray(start, end + 1))
  }

  /** Runs `operation` against the current upstream URL, re-resolving once if it was rejected. */
  private async withUpstream<T>(entry: StreamEntry, operation: (url: string) => Promise<T>): Promise<T> {
    try {
      return await operation(entry.upstream as string)
    } catch (error) {
      if (!(error instanceof UpstreamRejected)) throw error
      entry.upstream = await entry.resolve(true)
      entry.meta = undefined
      try {
        return await operation(entry.upstream)
      } catch (retryError) {
        // A fresh URL refused too: YouTube is withholding the rest of the stream.
        if (retryError instanceof UpstreamRejected) this.onUpstreamBlocked?.()
        throw retryError
      }
    }
  }

  private async probe(entry: StreamEntry): Promise<{ size: number; type: string }> {
    if (entry.meta) return entry.meta

    entry.meta = await this.withUpstream(entry, async (url) => {
      // googlevideo URLs carry the size and mime type; skip the network round-trip.
      const params = new URL(url).searchParams
      const clen = Number(params.get('clen'))
      const mime = params.get('mime')
      if (clen > 0 && mime) return { size: clen, type: mime }

      const response = await fetch(url, { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(15_000) })
      await response.body?.cancel()
      if (response.status === 403 || response.status === 410) throw new UpstreamRejected(response.status)
      const total = Number(response.headers.get('content-range')?.split('/')[1])
      const size = total > 0 ? total : Number(response.headers.get('content-length'))
      if (!size) throw new Error(`Upstream did not report a size (HTTP ${response.status})`)
      return { size, type: response.headers.get('content-type') ?? 'audio/mp4' }
    })
    return entry.meta
  }

  private async serveRemote(req: IncomingMessage, res: ServerResponse, entry: StreamEntry): Promise<void> {
    const { size, type } = await this.probe(entry)
    const range = parseRange(req.headers.range, size)
    if (range === 'invalid') {
      res.writeHead(416, { 'Content-Range': `bytes */${size}`, ...this.corsHeaders() }).end()
      return
    }
    const { start, end } = range ?? { start: 0, end: size - 1 }

    res.writeHead(range ? 206 : 200, {
      'Content-Type': type,
      'Content-Length': end - start + 1,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
      ...(range ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}),
      ...this.corsHeaders()
    })
    if (req.method === 'HEAD') {
      res.end()
      return
    }

    const abort = new AbortController()
    res.on('close', () => abort.abort())

    for (let position = start; position <= end && !abort.signal.aborted; ) {
      const chunkEnd = Math.min(end, position + UPSTREAM_CHUNK - 1)
      const written = await this.withUpstream(entry, (url) => this.pipeSlice(url, position, chunkEnd, res, abort.signal))
      if (written === 0) throw new Error('Upstream returned an empty slice')
      position += written
    }
    if (!abort.signal.aborted) res.end()
  }

  /** Streams bytes [from, to] of `url` into `res`; returns the number of bytes written. */
  private async pipeSlice(url: string, from: number, to: number, res: ServerResponse, signal: AbortSignal): Promise<number> {
    // A hung upstream must fail rather than leave the player waiting forever.
    const response = await fetch(url, {
      headers: { Range: `bytes=${from}-${to}` },
      signal: AbortSignal.any([signal, AbortSignal.timeout(SLICE_TIMEOUT_MS)])
    })
    if (response.status === 403 || response.status === 410) {
      await response.body?.cancel()
      throw new UpstreamRejected(response.status)
    }
    if (response.status !== 206 && !(response.status === 200 && from === 0)) {
      await response.body?.cancel()
      throw new Error(`Upstream responded ${response.status}`)
    }
    if (!response.body) return 0

    let remaining = to - from + 1
    let written = 0
    for await (const chunk of response.body) {
      if (signal.aborted) break
      const slice = chunk.byteLength > remaining ? chunk.subarray(0, remaining) : chunk
      remaining -= slice.byteLength
      written += slice.byteLength
      if (!res.write(slice)) await once(res, 'drain', { signal }).catch(() => undefined)
      if (remaining <= 0) break
    }
    return written
  }
}

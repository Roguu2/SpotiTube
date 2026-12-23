import { createServer, request as httpRequest, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { once } from 'node:events'
import { app } from 'electron'
import type { MediaCommand, NowPlayingInfo } from '@core/ipc'
import type { UnifiedTrack } from '@core/types'
import type { ProviderRegistry } from './ProviderRegistry'
import { isPrivateAddress, type StreamProxy } from './streamProxy'
import { getLyrics } from './lyrics'
import { onNowPlaying, sendMediaCommand } from './media'
import { errorMessage } from './http'

export const TV_BRIDGE_PORT = 4747
const MAX_BODY_BYTES = 128 * 1024
const VALID_COMMANDS = new Set<MediaCommand>(['play-pause', 'next', 'previous', 'stop'])
const YT_URL_TTL_MS = 4 * 60 * 60_000

export interface TvBridgeDeps {
  registry: ProviderRegistry
  proxy: StreamProxy
}

function findYtDlpBinary(): string {
  const localAppData = process.env['LOCALAPPDATA']
  if (localAppData) {
    const wingetBin = join(localAppData, 'Microsoft', 'WinGet', 'Links', 'yt-dlp.exe')
    if (existsSync(wingetBin)) return wingetBin
  }
  return process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp'
}

function extractDirectAudioUrl(videoId: string): Promise<string> {
  const bin = findYtDlpBinary()
  const args = [
    '--no-playlist',
    '--no-warnings',
    '-f',
    'bestaudio[ext=m4a]/bestaudio',
    '-g',
    `https://www.youtube.com/watch?v=${videoId}`
  ]
  const env = { ...process.env }
  const localAppData = process.env['LOCALAPPDATA']
  if (localAppData) {
    const wingetLinks = join(localAppData, 'Microsoft', 'WinGet', 'Links')
    if (existsSync(wingetLinks) && !(env['PATH'] ?? '').includes(wingetLinks)) {
      env['PATH'] = `${wingetLinks};${env['PATH'] ?? ''}`
    }
  }
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout: 25_000, env }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error((stderr || err.message).trim()))
        return
      }
      const line = stdout
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find((s) => s.startsWith('http://') || s.startsWith('https://'))
      if (!line) {
        reject(new Error('yt-dlp returned no audio URL'))
        return
      }
      resolve(line)
    })
  })
}

/**
 * Local-network HTTP bridge so VibeHub TV (on LG webOS) can browse SpotiTube
 * playlists, play direct audio/mp4 streams natively on the TV speakers, display
 * synced LRCLIB lyrics, and optionally remote-control desktop playback.
 * Only private LAN and loopback clients are accepted.
 */
export class TvBridge {
  private server: Server | null = null
  private nowPlaying: NowPlayingInfo | null = null
  private unsubNowPlaying: (() => void) | null = null
  private readonly directUrlCache = new Map<string, { url: string; expiresAt: number }>()
  private readonly directInflight = new Map<string, Promise<string>>()

  constructor(private readonly deps: TvBridgeDeps) {}

  async start(port = TV_BRIDGE_PORT): Promise<void> {
    if (this.server) return
    this.unsubNowPlaying = onNowPlaying((info) => {
      this.nowPlaying = info
    })

    const server = createServer((req, res) => {
      this.handle(req, res).catch((err: unknown) => {
        if (!res.headersSent) {
          this.json(res, 500, { error: errorMessage(err) })
        } else {
          res.destroy()
        }
      })
    })

    server.listen(port, '0.0.0.0')
    await once(server, 'listening')
    this.server = server
  }

  stop(): void {
    this.unsubNowPlaying?.()
    this.unsubNowPlaying = null
    this.server?.close()
    this.server?.closeAllConnections()
    this.server = null
  }

  private async resolveCachedDirectUrl(videoId: string, force = false): Promise<string> {
    const cached = this.directUrlCache.get(videoId)
    if (!force && cached && cached.expiresAt > Date.now()) {
      return cached.url
    }
    const existing = !force ? this.directInflight.get(videoId) : undefined
    if (existing) return existing

    const promise = extractDirectAudioUrl(videoId)
      .then((fresh) => {
        this.directUrlCache.set(videoId, { url: fresh, expiresAt: Date.now() + YT_URL_TTL_MS })
        return fresh
      })
      .finally(() => {
        this.directInflight.delete(videoId)
      })
    this.directInflight.set(videoId, promise)
    return promise
  }

  private corsHeaders(): Record<string, string> {
    return {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Range',
      'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges'
    }
  }

  private json(res: ServerResponse, status: number, body: unknown): void {
    const payload = JSON.stringify(body)
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(payload),
      ...this.corsHeaders()
    })
    res.end(payload)
  }

  private async readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
    const chunks: Buffer[] = []
    let total = 0
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      total += buf.length
      if (total > MAX_BODY_BYTES) throw new Error('Request body too large')
      chunks.push(buf)
    }
    const raw = Buffer.concat(chunks).toString('utf8').trim()
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const remote = req.socket.remoteAddress ?? ''
    if (!remote || !isPrivateAddress(remote)) {
      res.writeHead(403).end('LAN only')
      return
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, this.corsHeaders()).end()
      return
    }

    const hostHeader = req.headers.host || `127.0.0.1:${TV_BRIDGE_PORT}`
    const url = new URL(req.url ?? '/', `http://${hostHeader}`)
    const path = url.pathname

    if (req.method === 'GET' && path === '/api/health') {
      this.json(res, 200, {
        ok: true,
        app: 'SpotiTube',
        version: app.getVersion(),
        nowPlaying: this.nowPlaying
      })
      return
    }

    if (req.method === 'GET' && path === '/api/now-playing') {
      this.json(res, 200, { nowPlaying: this.nowPlaying })
      return
    }

    if (req.method === 'GET' && path === '/api/playlists') {
      const refresh = url.searchParams.get('refresh') === '1'
      const snapshot = refresh ? await this.deps.registry.getLibrary() : await this.deps.registry.getCachedLibrary()
      const hasReal = snapshot.playlists.some((p) => !p.isDemo)
      const playlists = hasReal ? snapshot.playlists.filter((p) => !p.isDemo) : snapshot.playlists
      this.json(res, 200, { playlists })
      return
    }

    const tracksMatch = /^\/api\/playlists\/([^/]+)\/tracks$/.exec(path)
    if (req.method === 'GET' && tracksMatch) {
      const playlistId = decodeURIComponent(tracksMatch[1])
      const tracks = await this.deps.registry.getPlaylistTracks(playlistId)
      this.json(res, 200, { tracks })
      return
    }

    if (req.method === 'POST' && path === '/api/resolve') {
      const body = await this.readJsonBody(req)
      const track = body.track as UnifiedTrack | undefined
      if (!track || typeof track.id !== 'string' || typeof track.title !== 'string') {
        this.json(res, 400, { error: 'Missing track payload' })
        return
      }
      const source = await this.deps.registry.getPlaybackSource(track)
      if (source.mode === 'stream' && source.url) {
        const tokenMatch = /\/stream\/([0-9a-f-]{36})$/.exec(source.url)
        const lanUrl = tokenMatch ? `http://${hostHeader}/api/stream/${tokenMatch[1]}` : source.url
        this.json(res, 200, { ...source, url: lanUrl })
        return
      }
      if (source.mode === 'embed' && source.candidate?.videoId) {
        const videoId = source.candidate.videoId
        try {
          const directUpstream = await this.resolveCachedDirectUrl(videoId)
          const proxyUrl = this.deps.proxy.register(
            `tv:${videoId}`,
            (force) => this.resolveCachedDirectUrl(videoId, force),
            directUpstream
          )
          const tokenMatch = /\/stream\/([0-9a-f-]{36})$/.exec(proxyUrl)
          const lanUrl = tokenMatch ? `http://${hostHeader}/api/stream/${tokenMatch[1]}` : proxyUrl
          this.json(res, 200, {
            mode: 'stream',
            url: lanUrl,
            videoId,
            candidate: source.candidate
          })
          return
        } catch {
          // If yt-dlp isn't available, fall back to embed
          this.json(res, 200, {
            ...source,
            videoId,
            embedUrl: `http://${hostHeader}/embed?v=${encodeURIComponent(videoId)}`
          })
          return
        }
      }
      this.json(res, 200, source)
      return
    }

    const streamMatch = /^\/api\/stream\/([0-9a-f-]{36})$/.exec(path)
    if ((req.method === 'GET' || req.method === 'HEAD') && streamMatch) {
      this.proxyStream(req, res, streamMatch[1])
      return
    }

    if (req.method === 'POST' && path === '/api/lyrics') {
      const body = await this.readJsonBody(req)
      const track = body.track as UnifiedTrack | undefined
      if (!track || typeof track.title !== 'string') {
        this.json(res, 400, { error: 'Missing track payload' })
        return
      }
      const lyrics = await getLyrics(track)
      this.json(res, 200, { lyrics })
      return
    }

    if (req.method === 'POST' && path === '/api/remote') {
      const body = await this.readJsonBody(req)
      const command = body.command as MediaCommand
      if (!VALID_COMMANDS.has(command)) {
        this.json(res, 400, { error: 'Invalid command' })
        return
      }
      sendMediaCommand(command)
      this.json(res, 200, { ok: true })
      return
    }

    this.json(res, 404, { error: 'Not found' })
  }

  private proxyStream(req: IncomingMessage, res: ServerResponse, token: string): void {
    const proxyPort = this.deps.proxy.getPort()
    if (!proxyPort) {
      this.json(res, 503, { error: 'StreamProxy not ready' })
      return
    }

    const forwardHeaders: Record<string, string> = {
      host: `127.0.0.1:${proxyPort}`
    }
    if (typeof req.headers.range === 'string') {
      forwardHeaders.range = req.headers.range
    }

    const upstream = httpRequest(
      {
        hostname: '127.0.0.1',
        port: proxyPort,
        path: `/stream/${token}`,
        method: req.method ?? 'GET',
        headers: forwardHeaders
      },
      (upRes) => {
        const outHeaders: Record<string, string | string[]> = { ...this.corsHeaders() }
        for (const key of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
          const val = upRes.headers[key]
          if (val !== undefined) outHeaders[key] = val
        }
        res.writeHead(upRes.statusCode ?? 200, outHeaders)
        upRes.pipe(res)
      }
    )

    upstream.on('error', (err) => {
      if (!res.headersSent) this.json(res, 502, { error: errorMessage(err) })
      else res.destroy()
    })
    res.on('close', () => upstream.destroy())
    upstream.end()
  }
}

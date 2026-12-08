import type { StreamCandidate } from '@core/types'
import { readStoredJson, writeStoredJson } from '@/lib/util'

/** Uploads YouTube refused to play here (Premium-only, region, removed…), tried last from then on. */
const REFUSED_KEY = 'spotitube.refusedUploads'
const MAX_REFUSED = 500

function readRefused(): string[] {
  const raw = readStoredJson(REFUSED_KEY)
  return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : []
}

const refusedUploads = new Set(readRefused())

export function rememberRefused(videoId: string): void {
  refusedUploads.delete(videoId)
  refusedUploads.add(videoId)
  writeStoredJson(REFUSED_KEY, [...refusedUploads].slice(-MAX_REFUSED))
}

/** Uploads known to be refused go last, keeping the rest in their order. */
export function refusedLast(candidates: StreamCandidate[]): StreamCandidate[] {
  return [...candidates.filter((c) => !refusedUploads.has(c.videoId)), ...candidates.filter((c) => refusedUploads.has(c.videoId))]
}

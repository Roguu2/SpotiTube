/** Small helpers shared across stores and components. */

/** The message of a thrown value, for toasts and error states. */
export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** A shuffled copy (Fisher–Yates); the input is left as it was. */
export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// localStorage holds per-device conveniences only (layout, volume, sort orders). It can throw
// (quota, storage disabled), and losing a value is always harmless, so failures are swallowed here.

export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // The value still holds for this session.
  }
}

/** Parsed JSON from localStorage, or `null` when missing or unreadable. Callers validate the shape. */
export function readStoredJson(key: string): unknown {
  const raw = readStorage(key)
  if (raw === null) return null
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

export function writeStoredJson(key: string, value: unknown): void {
  writeStorage(key, JSON.stringify(value))
}

import type { DiscoverCategory } from '@core/ipc'

export type DiscoverIconName =
  | 'sparkles'
  | 'flame'
  | 'guitar'
  | 'zap'
  | 'heart'
  | 'compass'
  | 'volume'
  | 'music'
  | 'film'
  | 'coffee'
  | 'sun'
  | 'star'
  | 'disc'
  | 'radio'
  | 'headphones'
  | 'party'
  | 'car'
  | 'moon'
  | 'rain'
  | 'gamepad'

export interface CategoryStyle {
  id: string
  rank: number
  icon: DiscoverIconName
  /** Short English tagline passed through `t(...)` in the UI. */
  tagline: string
  /** Rich multi-stop CSS background gradient. */
  gradient: string
  /** Subtle glow colour for active spotlight panels. */
  glow: string
  /** Optional accent bar / pill tint. */
  accent: string
}

interface Rule extends CategoryStyle {
  match: RegExp
  exclude?: RegExp
  group?: 'mood' | 'genre'
  /** Which time-of-day buckets this category fits best. */
  times?: TimeBucket[]
}

export type TimeBucket = 'morning' | 'afternoon' | 'evening' | 'night'

export function timeOfDayBucket(hour: number): TimeBucket {
  if (hour >= 6 && hour < 11) return 'morning'
  if (hour >= 11 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 22) return 'evening'
  return 'night'
}

const MOOD_RULES: Rule[] = [
  {
    id: 'chill',
    rank: 1,
    group: 'mood',
    match: /\b(chill|relaks|odpocz|spokoj|calm|lo[- ]?fi)\b/i,
    icon: 'headphones',
    tagline: 'Unwind & slow down',
    gradient: 'linear-gradient(135deg, #0f4c5c 0%, #1b3a4b 55%, #0b1e29 100%)',
    glow: 'rgba(56, 189, 248, 0.28)',
    accent: '#38bdf8',
    times: ['afternoon', 'evening', 'night']
  },
  {
    id: 'feel-good',
    rank: 2,
    group: 'mood',
    match: /\b(feel\s*good|dobry\s*nastr|happy|weso|uplift|rado)\b/i,
    icon: 'sun',
    tagline: 'Instant mood lift',
    gradient: 'linear-gradient(135deg, #c2410c 0%, #9d174d 55%, #3b0a22 100%)',
    glow: 'rgba(251, 146, 60, 0.30)',
    accent: '#fb923c',
    times: ['morning', 'afternoon']
  },
  {
    id: 'workout',
    rank: 3,
    group: 'mood',
    match: /\b(workout|trening|fitness|gym|siłown|sport)\b/i,
    icon: 'zap',
    tagline: 'High-tempo push',
    gradient: 'linear-gradient(135deg, #15803d 0%, #0f766e 55%, #052e16 100%)',
    glow: 'rgba(34, 197, 94, 0.30)',
    accent: '#4ade80',
    times: ['morning', 'afternoon', 'evening']
  },
  {
    id: 'focus',
    rank: 4,
    group: 'mood',
    match: /\b(focus|skupieni|study|nauk|work|prac|koncentr)\b/i,
    icon: 'coffee',
    tagline: 'Deep work & flow',
    gradient: 'linear-gradient(135deg, #3730a3 0%, #1e3a5f 55%, #0f172a 100%)',
    glow: 'rgba(129, 140, 248, 0.28)',
    accent: '#818cf8',
    times: ['morning', 'afternoon']
  },
  {
    id: 'party',
    rank: 5,
    group: 'mood',
    match: /\b(party|imprez|club|klub)\b/i,
    icon: 'party',
    tagline: 'Turn the volume up',
    gradient: 'linear-gradient(135deg, #a21caf 0%, #6d28d9 55%, #2e1065 100%)',
    glow: 'rgba(232, 121, 249, 0.32)',
    accent: '#e879f9',
    times: ['evening', 'night']
  },
  {
    id: 'energize',
    rank: 6,
    group: 'mood',
    match: /\b(energ)/i,
    icon: 'flame',
    tagline: 'Wake up & move',
    gradient: 'linear-gradient(135deg, #d97706 0%, #b91c1c 55%, #450a0a 100%)',
    glow: 'rgba(245, 158, 11, 0.30)',
    accent: '#fbbf24',
    times: ['morning', 'afternoon']
  },
  {
    id: 'commute',
    rank: 7,
    group: 'mood',
    match: /\b(commute|drodze|drive|jazd|podróż|travel)\b/i,
    icon: 'car',
    tagline: 'Soundtrack for the road',
    gradient: 'linear-gradient(135deg, #0369a1 0%, #1d4ed8 55%, #0c193a 100%)',
    glow: 'rgba(56, 189, 248, 0.28)',
    accent: '#60a5fa',
    times: ['morning', 'evening']
  },
  {
    id: 'sleep',
    rank: 8,
    group: 'mood',
    match: /\b(sleep|sen|noc|night|dobranoc)\b/i,
    icon: 'moon',
    tagline: 'Drift off softly',
    gradient: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 55%, #09091a 100%)',
    glow: 'rgba(165, 180, 252, 0.25)',
    accent: '#a5b4fc',
    times: ['night']
  },
  {
    id: 'romance',
    rank: 9,
    group: 'mood',
    match: /\b(romanc|romantycz|love|miło)\b/i,
    icon: 'heart',
    tagline: 'Warm & close',
    gradient: 'linear-gradient(135deg, #be123c 0%, #831843 55%, #3b0719 100%)',
    glow: 'rgba(251, 113, 133, 0.30)',
    accent: '#fb7185',
    times: ['evening', 'night']
  },
  {
    id: 'sad',
    rank: 10,
    group: 'mood',
    match: /\b(sad|smut|melanchol)\b/i,
    icon: 'rain',
    tagline: 'Rainy-day songs',
    gradient: 'linear-gradient(135deg, #334155 0%, #1e3a5f 55%, #0f172a 100%)',
    glow: 'rgba(148, 163, 184, 0.25)',
    accent: '#94a3b8',
    times: ['evening', 'night']
  },
  {
    id: 'gaming',
    rank: 11,
    group: 'mood',
    match: /\b(gaming|gry)\b/i,
    icon: 'gamepad',
    tagline: 'Lock in & play',
    gradient: 'linear-gradient(135deg, #6d28d9 0%, #0e7490 55%, #111827 100%)',
    glow: 'rgba(167, 139, 250, 0.30)',
    accent: '#a78bfa',
    times: ['afternoon', 'evening', 'night']
  }
]

const GENRE_RULES: Rule[] = [
  {
    id: 'pop',
    rank: 1,
    group: 'genre',
    match: /\bpop\b/i,
    exclude: /\b(k[- ]?pop|j[- ]?pop|c[- ]?pop|mandopop|cantopop|desi|indian|turkish|arabic|iranian|iraqi|latin|sertanejo|opm|thai|viet|indo)\b/i,
    icon: 'sparkles',
    tagline: 'Big hooks & chart-toppers',
    gradient: 'linear-gradient(135deg, #db2777 0%, #9333ea 58%, #3b0764 100%)',
    glow: 'rgba(236, 72, 153, 0.32)',
    accent: '#f472b6',
    times: ['morning', 'afternoon']
  },
  {
    id: 'hiphop',
    rank: 2,
    group: 'genre',
    match: /\b(hip[- ]?hop|rap)\b/i,
    exclude: /\b(desi|indian|arabic|turkish|french|german|italian|spanish|korean|japanese|russian|ukrainian)\b/i,
    icon: 'flame',
    tagline: 'Beats, bars & flow',
    gradient: 'linear-gradient(135deg, #ea580c 0%, #b91c1c 58%, #3b0a0a 100%)',
    glow: 'rgba(249, 115, 22, 0.32)',
    accent: '#fb923c',
    times: ['afternoon', 'evening']
  },
  {
    id: 'rock',
    rank: 3,
    group: 'genre',
    match: /\brock\b/i,
    exclude: /\b(latin|spanish|arabic|turkish|japanese|korean|russian|indian)\b/i,
    icon: 'guitar',
    tagline: 'Guitars & timeless anthems',
    gradient: 'linear-gradient(135deg, #be123c 0%, #7f1d1d 58%, #1f0a0c 100%)',
    glow: 'rgba(244, 63, 94, 0.30)',
    accent: '#fb7185',
    times: ['afternoon', 'evening']
  },
  {
    id: 'electronic',
    rank: 4,
    group: 'genre',
    match: /\b(electronic|elektroniczn|dance|taneczn|edm|house|techno|trance)\b/i,
    icon: 'zap',
    tagline: 'Synths, house & bass',
    gradient: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 58%, #17153b 100%)',
    glow: 'rgba(56, 189, 248, 0.32)',
    accent: '#38bdf8',
    times: ['evening', 'night']
  },
  {
    id: 'rnb',
    rank: 5,
    group: 'genre',
    match: /\b(r&b|rnb|soul)\b/i,
    icon: 'heart',
    tagline: 'Smooth grooves & vocals',
    gradient: 'linear-gradient(135deg, #7e22ce 0%, #9d174d 58%, #2e073f 100%)',
    glow: 'rgba(192, 132, 252, 0.30)',
    accent: '#c084fc',
    times: ['evening', 'night']
  },
  {
    id: 'indie',
    rank: 6,
    group: 'genre',
    match: /\b(indie|alternat)/i,
    icon: 'compass',
    tagline: 'Fresh & off the beaten path',
    gradient: 'linear-gradient(135deg, #0d9488 0%, #155e75 58%, #082f49 100%)',
    glow: 'rgba(45, 212, 191, 0.28)',
    accent: '#2dd4bf',
    times: ['afternoon', 'evening']
  },
  {
    id: 'metal',
    rank: 7,
    group: 'genre',
    match: /\bmetal\b/i,
    icon: 'volume',
    tagline: 'Heavy riffs & raw energy',
    gradient: 'linear-gradient(135deg, #52525b 0%, #7f1d1d 58%, #18181b 100%)',
    glow: 'rgba(239, 68, 68, 0.26)',
    accent: '#f87171'
  },
  {
    id: 'jazz',
    rank: 8,
    group: 'genre',
    match: /\bjazz\b/i,
    icon: 'music',
    tagline: 'Warm brass & late nights',
    gradient: 'linear-gradient(135deg, #b45309 0%, #78350f 58%, #1c1208 100%)',
    glow: 'rgba(245, 158, 11, 0.28)',
    accent: '#fbbf24',
    times: ['evening', 'night']
  },
  {
    id: 'classical',
    rank: 9,
    group: 'genre',
    match: /\b(classical|klasyczn)/i,
    icon: 'music',
    tagline: 'Timeless orchestral works',
    gradient: 'linear-gradient(135deg, #1d4ed8 0%, #312e81 58%, #0f172a 100%)',
    glow: 'rgba(96, 165, 250, 0.26)',
    accent: '#93c5fd',
    times: ['morning', 'afternoon', 'night']
  },
  {
    id: 'soundtracks',
    rank: 10,
    group: 'genre',
    match: /\b(soundtrack|film|muzyka\s+filmowa|gaming|gry|anime|musical)\b/i,
    icon: 'film',
    tagline: 'Cinema, games & worlds',
    gradient: 'linear-gradient(135deg, #4338ca 0%, #0f766e 58%, #0f172a 100%)',
    glow: 'rgba(129, 140, 248, 0.28)',
    accent: '#818cf8'
  },
  {
    id: 'folk',
    rank: 11,
    group: 'genre',
    match: /\b(folk|acoustic|akustyczn|singer|songwriter)\b/i,
    icon: 'coffee',
    tagline: 'Warm strings & stories',
    gradient: 'linear-gradient(135deg, #15803d 0%, #854d0e 58%, #1c1917 100%)',
    glow: 'rgba(74, 222, 128, 0.26)',
    accent: '#86efac',
    times: ['morning', 'afternoon']
  },
  {
    id: 'latin',
    rank: 12,
    group: 'genre',
    match: /\b(latin|latynos|reggaeton)\b/i,
    icon: 'sun',
    tagline: 'Rhythm & summer heat',
    gradient: 'linear-gradient(135deg, #e11d48 0%, #d97706 58%, #451a03 100%)',
    glow: 'rgba(251, 146, 60, 0.30)',
    accent: '#fb923c'
  },
  {
    id: 'kpop',
    rank: 13,
    group: 'genre',
    match: /\bk[- ]?pop\b/i,
    icon: 'star',
    tagline: 'High-energy global hits',
    gradient: 'linear-gradient(135deg, #ec4899 0%, #6366f1 58%, #1e1b4b 100%)',
    glow: 'rgba(244, 114, 182, 0.30)',
    accent: '#f472b6'
  },
  {
    id: 'decades',
    rank: 14,
    group: 'genre',
    match: /\b(19[6-9]0|20[01]0|oldies|lata\s+\d0|dekad|classic\s+hits|retro|disco|funk)\b/i,
    icon: 'disc',
    tagline: 'Throwbacks & classics',
    gradient: 'linear-gradient(135deg, #9333ea 0%, #c2410c 58%, #27101f 100%)',
    glow: 'rgba(192, 132, 252, 0.28)',
    accent: '#d8b4fe'
  },
  {
    id: 'staples',
    rank: 15,
    group: 'genre',
    match: /\b(blues|country|reggae|polsk|polish)\b/i,
    icon: 'radio',
    tagline: 'Everyday favorites',
    gradient: 'linear-gradient(135deg, #047857 0%, #1d4ed8 58%, #0f172a 100%)',
    glow: 'rgba(52, 211, 153, 0.26)',
    accent: '#34d399'
  }
]

function fallbackStyle(category: DiscoverCategory): CategoryStyle {
  let hash = 0
  for (let i = 0; i < category.title.length; i++) hash = (hash * 31 + category.title.charCodeAt(i)) | 0
  const h = Math.abs(hash) % 360
  return {
    id: `other:${category.id}`,
    rank: 999,
    icon: category.group === 'mood' ? 'sparkles' : 'music',
    tagline: category.group === 'mood' ? 'Set the atmosphere' : 'Explore playlists',
    gradient: `linear-gradient(135deg, hsl(${h} 58% 36%) 0%, hsl(${(h + 36) % 360} 52% 22%) 60%, hsl(${(h + 20) % 360} 35% 11%) 100%)`,
    glow: `hsla(${h}, 72%, 58%, 0.26)`,
    accent: `hsl(${h} 78% 68%)`
  }
}

function matchRule(category: DiscoverCategory): Rule | null {
  const pool = category.group === 'mood' ? MOOD_RULES : GENRE_RULES
  for (const rule of pool) {
    if (rule.match.test(category.title) && (!rule.exclude || !rule.exclude.test(category.title))) {
      return rule
    }
  }
  // Cross-check the other table in case YouTube Music grouped a mood/genre differently.
  const other = category.group === 'mood' ? GENRE_RULES : MOOD_RULES
  for (const rule of other) {
    if (rule.match.test(category.title) && (!rule.exclude || !rule.exclude.test(category.title))) {
      return rule
    }
  }
  return null
}

export interface StyledCategory {
  category: DiscoverCategory
  style: CategoryStyle
  isPopular: boolean
  times: TimeBucket[]
}

export interface CuratedDiscover {
  /** Moods & moments sorted with the most approachable everyday moods first. */
  moods: StyledCategory[]
  /** Top universally popular genres showcased as hero cards. */
  popularGenres: StyledCategory[]
  /** Remaining regional / niche genres tucked cleanly into the expandable explorer. */
  moreGenres: StyledCategory[]
  /** 3–4 contextual picks matched to the current time of day. */
  forRightNow: StyledCategory[]
  /** Combined popular pool used by "Surprise me" so random picks feel great. */
  surprisePool: DiscoverCategory[]
}

const MAX_POPULAR_GENRES = 12

export function styleCategory(category: DiscoverCategory): StyledCategory {
  const rule = matchRule(category)
  if (rule) {
    return { category, style: rule, isPopular: true, times: rule.times ?? [] }
  }
  return { category, style: fallbackStyle(category), isPopular: false, times: [] }
}

/**
 * Curates raw YouTube Music categories so popular, universally appealing moods
 * and genres take center stage, while niche/regional categories remain cleanly
 * accessible under "More genres".
 */
export function curateDiscover(categories: DiscoverCategory[], hour = new Date().getHours()): CuratedDiscover {
  const styled = categories.map(styleCategory)
  const moods = styled.filter((s) => s.category.group === 'mood').sort((a, b) => a.style.rank - b.style.rank)
  const allGenres = styled.filter((s) => s.category.group === 'genre').sort((a, b) => a.style.rank - b.style.rank)

  const matchedPopular = allGenres.filter((s) => s.isPopular)
  const popularGenres =
    matchedPopular.length >= 6
      ? matchedPopular.slice(0, MAX_POPULAR_GENRES)
      : allGenres.slice(0, Math.min(MAX_POPULAR_GENRES, allGenres.length))
  const popularIds = new Set(popularGenres.map((s) => s.category.id))
  const moreGenres = allGenres.filter((s) => !popularIds.has(s.category.id))

  const bucket = timeOfDayBucket(hour)
  const timeMatched = [...moods, ...popularGenres].filter((s) => s.times.includes(bucket))
  const forRightNow = (timeMatched.length >= 3 ? timeMatched : [...moods, ...popularGenres]).slice(0, 4)

  const surprisePool = [...moods.filter((m) => m.isPopular), ...popularGenres].map((s) => s.category)
  return {
    moods,
    popularGenres,
    moreGenres,
    forRightNow,
    surprisePool: surprisePool.length ? surprisePool : categories
  }
}

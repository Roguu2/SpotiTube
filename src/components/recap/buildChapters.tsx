import type { ReactNode } from 'react'
import { LoaderCircle, Radio } from 'lucide-react'
import type { Recap } from '@core/ipc'
import { artistLine, type UnifiedTrack } from '@core/types'
import { CrateDigging, MonthEqualizer, songOptions, type PickOption } from './chapters'
import { Rise, comparison, duration, durationText, number, personality } from './parts'
import { Odometer, RisingLetters } from './effects'
import { Chip, Chips, CoverLabel, GenreSong, GenreSticker, Headline, HourBars, Kicker, LineupPoster, PrintedLabel, Quip, hourLabel } from './liner'
import { locale, t, tn } from '@/i18n'

export const CHAPTER_MS = 8_500

export interface Chapter {
  code: string
  title: string
  /** Glow behind the record, "r g b". */
  accent: string
  /** Day the needle sits on; null lifts it. */
  needle: number | null
  /** Glide the needle there over the whole chapter (the year playing through). */
  sweep?: boolean
  highlight?: number | null
  label: ReactNode
  ring?: string
  content: ReactNode
  /** The last chapter waits for you. */
  final?: boolean
  /** `stage`: the content takes the whole stage, the record steps aside. */
  layout?: 'record' | 'stage'
  /** A pick-one game; the chapter waits for your answer. `plays`: the song that starts once you've answered. */
  quiz?: { question: string; options: PickOption[]; answerId: string; round?: boolean; plays?: UnifiedTrack }
  /** The soundtrack switches to your #1 song here (the big reveal), and stays on it. */
  dropsTopSong?: boolean
  /** The soundtrack moves on to this song when you reach the chapter (after its intro), and stays on it. */
  song?: UnifiedTrack
  /** Optional tracks queued right after `song` while on this chapter (e.g. more songs from the #1 genre). */
  nextSongs?: UnifiedTrack[]
  /** Confetti when the chapter opens. */
  burst?: boolean
  /** Shows "grab the record" until you've scratched it. */
  scratchHint?: boolean
  /** The cover the background's colours come from (otherwise the song playing). */
  cover?: string
  /** A short film before the chapter: covers rushing past, or the record winding down. */
  intro?: 'tunnel' | 'spin-down'
  /** Your covers drift up behind the chapter, like memories. */
  floaters?: boolean
  /** Songs you can tap to hear, listed under the chapter's text. */
  songList?: { start: number; items: { track: UnifiedTrack; plays: number }[] }
}

/** How long a chapter's intro film runs. */
export const INTRO_MS: Record<NonNullable<Chapter['intro']>, number> = { tunnel: 3_400, 'spin-down': 2_800 }

/** A stable order for a game's options, so they don't reshuffle when the chapters are rebuilt. */
function stableShuffle<T extends { id: string }>(items: T[], seed: number): T[] {
  const hash = (text: string): number => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0) + seed) % 1_000_003, 7)
  return [...items].sort((a, b) => hash(a.id) - hash(b.id))
}

function percentChange(now: number, before: number): number {
  return Math.round(((now - before) / before) * 100)
}

/** "From pop to thrash metal": your top genre against the one furthest from it (sharing no word). */
function rangeLine(genres: string[]): string {
  const words = new Set(genres[0].toLowerCase().split(/[\s-]+/))
  const far = [...genres.slice(1)].reverse().find((g) => !g.toLowerCase().split(/[\s-]+/).some((w) => words.has(w)))
  return far ? t("From {first} to {far}. That's range.", { first: genres[0], far }) : t('You know exactly what you like.')
}

export function buildChapters(recap: Recap, genres: string[] | null, genreSongs: Record<string, UnifiedTrack[]>, previous: Recap | null): Chapter[] {
  const total = recap.days.length
  const year = recap.year
  const activeDays = recap.days.filter((m) => m > 0).length
  const biggest = recap.days.reduce((best, m, i) => (m > recap.days[best] ? i : best), 0)
  const [top, ...rest] = recap.topTracks
  const headliner = recap.topArtists[0]
  const headlinerSong = (() => {
    const theirs = headliner?.songs ?? []
    return theirs.find((t) => t.id !== top?.track.id) ?? theirs[0]
  })()
  const vibe = recap.peakHour !== null ? personality(recap.peakHour) : null
  const chapters: Omit<Chapter, 'code'>[] = []
  const pool = recap.topTracks.map((t) => t.track)
  // The soundtrack moves on every few chapters, each time to a song you haven't heard in it yet.
  // Your #1 is kept for its reveal.
  const heard = new Set<string>(top ? [top.track.id] : [])
  // The year's first song is kept for Track one, and your #2 for Deep cuts.
  const firstSong = recap.firstTrack && recap.firstTrack.track.id !== top?.track.id ? recap.firstTrack.track : undefined
  for (const kept of [firstSong, rest[0]?.track]) if (kept) heard.add(kept.id)
  const fresh = (preferred?: UnifiedTrack): UnifiedTrack | undefined => {
    const song = preferred && !heard.has(preferred.id) ? preferred : pool.find((t) => !heard.has(t.id))
    if (song) heard.add(song.id)
    return song
  }

  chapters.push({
    title: t('Hello, {year}', { year }),
    accent: '168 85 247',
    needle: 0,
    song: fresh(),
    scratchHint: true,
    label: <PrintedLabel top="SpotiTube" big={String(year)} colors={['#f5d0fe', '#c084fc']} />,
    ring: t('SPOTITUBE RECAP · {year} · ', { year }),
    content: (
      <Rise>
        <p className="font-cozy text-[clamp(90px,11vw,180px)] leading-[0.85] font-bold tracking-tighter italic">
          <RisingLetters text={String(year)} delay={0.6} stagger={0.16} />
        </p>
        <Rise delay={1.5}>
          <p className="font-cozy mt-3 text-[clamp(28px,3vw,46px)] font-semibold italic text-white/85">{t('your year in music.')}</p>
        </Rise>
      </Rise>
    )
  })

  if (recap.firstTrack) {
    const first = recap.firstTrack
    chapters.push({
      title: t('Where it began'),
      floaters: true,
      accent: '45 212 191',
      needle: 2,
      // The first song of your year plays (unless it's your #1, which waits for its reveal).
      song: firstSong,
      cover: first.track.artworkUrl,
      label: <CoverLabel src={first.track.artworkUrl} />,
      ring: t('FIRST SONG · {year} · ', { year }),
      content: (
        <>
          <Rise>
            <Kicker>{t('The first song you played in {year}', { year })}</Kicker>
          </Rise>
          <Rise delay={0.2}>
            <Headline className="mt-4 line-clamp-2">{first.track.title}</Headline>
            <p className="mt-3 text-[20px] text-white/65">{artistLine(first.track)}</p>
          </Rise>
          <Chips>
            <Chip>{new Date(first.at).toLocaleDateString(locale, { day: 'numeric', month: 'long' })}</Chip>
          </Chips>
        </>
      )
    })
  }

  const change = previous && previous.minutes > 0 ? percentChange(recap.minutes, previous.minutes) : null
  const listened = duration(recap.minutes)
  const compare = comparison(recap.minutes)
  chapters.push({
    title: t('Time well spent'),
    accent: '52 211 153',
    needle: total,
    sweep: true,
    label: <PrintedLabel top={t('Listened')} big={`${number(Math.round(recap.minutes / 60))}h`} bottom={String(year)} colors={['#bbf7d0', '#34d399']} />,
    content: (
      <>
        <Rise>
          <Kicker>{t('This year you listened for')}</Kicker>
        </Rise>
        <Rise delay={0.1}>
          <p className="font-cozy mt-3 text-[clamp(72px,9vw,150px)] leading-none font-bold tracking-tight tabular-nums">
            <Odometer value={listened.value} />
          </p>
          <p className="font-cozy mt-1 text-[30px] font-semibold text-white/85 italic">{listened.unit}</p>
        </Rise>
        {compare && (
          <Rise delay={1.4}>
            <p className="mt-4 text-[18px] text-white/75">{compare}</p>
          </Rise>
        )}
        <Chips delay={0.8}>
          <Chip>{tn(recap.uniqueTracks, '{n} different song', '{n} different songs', { n: number(recap.uniqueTracks) })}</Chip>
          <Chip>{tn(recap.uniqueArtists, '{n} artist', '{n} artists', { n: number(recap.uniqueArtists) })}</Chip>
          <Chip>{tn(activeDays, 'music on {n} day', 'music on {n} days', { n: number(activeDays) })}</Chip>
          {change !== null && (
            <Chip tone="gold">
              {change >= 0
                ? t('▲ {percent}% more than {year}', { percent: number(change), year: previous?.year ?? '' })
                : t('▼ {percent}% less than {year}', { percent: number(-change), year: previous?.year ?? '' })}
            </Chip>
          )}
        </Chips>
        <Quip delay={2.4}>
          {recap.minutes >= 1440
            ? tn(Math.round(recap.minutes / 1440), "That's {n} full day. Hope you blinked.", "That's {n} full days. Hope you blinked.", {
                n: number(Math.round(recap.minutes / 1440))
              })
            : t('Every minute counts. Literally, we counted.')}
        </Quip>
      </>
    )
  })

  if (top && new Set(pool.map((t) => t.artworkUrl)).size >= 3) {
    const covers = new Set([top.track.artworkUrl])
    const others = stableShuffle(pool.slice(1, 10), year)
      .filter((t) => (covers.has(t.artworkUrl) ? false : (covers.add(t.artworkUrl), true)))
      .slice(0, 2)
    chapters.push({
      title: t('Pop quiz'),
      accent: '250 204 21',
      needle: total * 0.28,
      layout: 'stage',
      label: null,
      quiz: {
        question: t('Your most played song?'),
        options: songOptions(stableShuffle([top.track, ...others], year + 1)),
        answerId: top.track.id,
        // Whatever you pick, the right answer plays: your #1.
        plays: top.track
      },
      content: null
    })
  }

  if (top) {
    chapters.push({
      title: t('Your obsession'),
      floaters: true,
      accent: '251 113 133',
      needle: total * 0.35,
      dropsTopSong: true,
      burst: true,
      intro: 'tunnel',
      cover: top.track.artworkUrl,
      label: <CoverLabel src={top.track.artworkUrl} />,
      ring: t('{title} · YOUR #1 · ', { title: top.track.title.toUpperCase() }),
      content: (
        <>
          <Rise>
            <Kicker>{t('Your #1 song')}</Kicker>
          </Rise>
          <Rise delay={0.2}>
            <Headline className="mt-4 line-clamp-2">{top.track.title}</Headline>
            <p className="mt-3 text-[20px] text-white/65">{artistLine(top.track)}</p>
          </Rise>
          <Chips>
            <Chip tone="gold">{tn(top.plays, 'played {n} time', 'played {n} times', { n: number(top.plays) })}</Chip>
            <Chip>{t('{duration} of this song', { duration: durationText(top.minutes) })}</Chip>
          </Chips>
          <Quip>{top.plays >= 50 ? t('No judgement. Okay, maybe a little.') : t('A classic in the making.')}</Quip>
        </>
      )
    })
  }

  if (rest.length) {
    chapters.push({
      title: t('On repeat'),
      floaters: true,
      accent: '251 146 60',
      needle: total * 0.5,
      song: rest[0].track,
      cover: rest[0].track.artworkUrl,
      label: <CoverLabel src={rest[0].track.artworkUrl} />,
      content: (
        <div className="w-full max-w-[540px]">
          <Rise>
            <Headline>{t('Also on repeat')}</Headline>
          </Rise>
          <Rise delay={0.15}>
            <p className="mt-3 text-[16px] text-white/65">
              {tn(Math.min(5, rest.length), 'Your next {n} most played song, counted down.', 'Your next {n} most played songs, counted down.')}
            </p>
          </Rise>
        </div>
      ),
      songList: { start: 2, items: rest.slice(0, 5).map((t) => ({ track: t.track, plays: t.plays })) }
    })
  }

  if (recap.topArtists.length >= 3) {
    chapters.push({
      title: t('Guess who'),
      accent: '244 114 182',
      needle: total * 0.54,
      layout: 'stage',
      label: null,
      quiz: {
        question: t('Your #1 artist?'),
        options: stableShuffle(
          recap.topArtists.slice(0, 3).map((a) => ({ id: a.name, title: a.name, artworkUrl: a.artworkUrl })),
          year + 2
        ),
        answerId: recap.topArtists[0].name,
        round: true,
        // Answered, the music switches to your #1 artist: another of their songs if your #1 song is theirs.
        plays: headlinerSong
      },
      content: null
    })
    chapters.push({
      title: t('Your crew'),
      accent: '217 119 6',
      needle: total * 0.58,
      layout: 'stage',
      label: null,
      content: <CrateDigging artists={recap.topArtists} />
    })
  }

  if (headliner) {
    chapters.push({
      title: t('Main character'),
      floaters: true,
      accent: '56 189 248',
      needle: total * 0.62,
      cover: headliner.artworkUrl,
      burst: true,
      label: <CoverLabel src={headliner.artworkUrl} />,
      ring: t('YOUR #1 ARTIST · {name} · ', { name: headliner.name.toUpperCase() }),
      content: (
        <div className="w-full">
          <Rise>
            <Kicker>{t('Your {year} lineup', { year })}</Kicker>
          </Rise>
          <div className="mt-6">
            <LineupPoster artists={recap.topArtists} />
          </div>
          <Chips delay={1}>
            <Chip tone="gold">{t('{duration} with {name}', { duration: durationText(headliner.minutes), name: headliner.name })}</Chip>
          </Chips>
          <Quip delay={1.4}>{t('{name} should probably start paying rent.', { name: headliner.name })}</Quip>
        </div>
      )
    })
  }

  const topGenreTracks = genres?.[0] ? (genreSongs[genres[0]] ?? []) : []
  const topGenreSong =
    topGenreTracks.find((track) => !heard.has(track.id) && track.id !== headlinerSong?.id) ??
    topGenreTracks.find((track) => track.id !== headlinerSong?.id) ??
    topGenreTracks[0]
  if (topGenreSong) heard.add(topGenreSong.id)

  chapters.push({
    title: t('Your vibe'),
    accent: '163 230 53',
    // Wait for the #1 genre to finish loading before switching; then play a track from that genre.
    song: genres === null ? undefined : (topGenreSong ?? fresh()),
    nextSongs: topGenreTracks.length > 1 ? topGenreTracks : undefined,
    cover: topGenreSong?.artworkUrl,
    needle: total * 0.72,
    label: <PrintedLabel top={t('Top genre')} big={genres === null ? '…' : (genres[0] ?? t('Your own'))} colors={['#ecfccb', '#a3e635']} />,
    ring: genres?.length ? `${genres.join(' · ').toUpperCase()} · ` : undefined,
    content:
      genres === null ? (
        <div className="flex items-center gap-3 text-white/60">
          <LoaderCircle size={20} className="animate-spin" /> {t('Listening…')}
        </div>
      ) : !genres.length ? (
        // Kept even without genres, so the chapters after it don't shift while you're on them.
        <Rise>
          <Headline>{t('Too eclectic to label.')}</Headline>
        </Rise>
      ) : (
        // Mostly X, said plainly; then every genre as a sticker slapped on, and the songs behind the top one.
        <div className="max-w-[540px]">
          <Rise>
            <Kicker>{t('Your sound')}</Kicker>
          </Rise>
          <Rise delay={0.1} className="mt-3">
            <Headline>
              {t('Mostly')} <span className="text-lime-300 lowercase">{genres[0]}</span>
            </Headline>
          </Rise>
          <Rise delay={0.3}>
            <p className="mt-3 text-[16px] text-white/65">{t('Going by the artists you played the most.')}</p>
          </Rise>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {genres.slice(0, 5).map((genre, i) => (
              <GenreSticker key={genre} genre={genre} rank={i} delay={0.6 + i * 0.18} />
            ))}
          </div>
          {(genreSongs[genres[0]] ?? []).length > 0 && (
            <>
              <Rise delay={0.8 + Math.min(5, genres.length) * 0.18}>
                <p className="mt-8 text-[11px] font-bold tracking-[0.3em] text-white/50 uppercase">{t('Your {genre} songs', { genre: genres[0] })}</p>
              </Rise>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(genreSongs[genres[0]] ?? []).slice(0, 3).map((song, k) => (
                  <GenreSong key={song.id} song={song} delay={1 + Math.min(5, genres.length) * 0.18 + k * 0.1} />
                ))}
              </div>
            </>
          )}
          <Quip delay={2.4}>{rangeLine(genres)}</Quip>
        </div>
      )
  })

  if (recap.months.filter((m) => m > 0).length >= 2) {
    chapters.push({
      title: t('Month by month'),
      accent: '96 165 250',
      needle: total * 0.77,
      layout: 'stage',
      label: null,
      content: <MonthEqualizer months={recap.months} year={year} />
    })
  }

  if (vibe && recap.peakHour !== null) {
    chapters.push({
      title: vibe.title,
      accent: recap.peakHour >= 17 || recap.peakHour < 5 ? '129 140 248' : '251 191 36',
      needle: total * 0.82,
      label: <PrintedLabel top={t('Peak hour')} big={hourLabel(recap.peakHour)} colors={['#e0e7ff', '#818cf8']} />,
      content: (
        <div className="w-full max-w-[540px]">
          <Rise>
            <Headline>{vibe.title}</Headline>
          </Rise>
          <Chips delay={0.4}>
            <Chip tone="gold">{t('you listened most around {hour}', { hour: hourLabel(recap.peakHour) })}</Chip>
          </Chips>
          <Rise delay={0.3} className="mt-8">
            <HourBars hours={recap.hours} peak={recap.peakHour} />
          </Rise>
          <Quip delay={1.6}>{vibe.line}</Quip>
        </div>
      )
    })
  }

  if (recap.biggestDay) {
    const date = new Date(year, 0, 1 + biggest)
    chapters.push({
      title: t('That one day'),
      accent: '244 244 245',
      song: fresh(),
      needle: biggest + 0.5,
      highlight: biggest,
      label: (
        <PrintedLabel top={t('Biggest day')} big={date.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} colors={['#fafafa', '#a1a1aa']} />
      ),
      content: (
        <>
          <Rise>
            <Kicker>{t('Your biggest day')}</Kicker>
          </Rise>
          <Rise delay={0.2}>
            <Headline className="mt-4 first-letter:uppercase">
              {date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
            </Headline>
          </Rise>
          <Chips>
            <Chip tone="gold">{t('{duration} of music that day', { duration: durationText(recap.biggestDay.minutes) })}</Chip>
            {recap.longestStreak > 1 && (
              <Chip>{tn(recap.longestStreak, '{n} day in a row with music', '{n} days in a row with music', { n: number(recap.longestStreak) })}</Chip>
            )}
          </Chips>
          <Quip>{t("What happened that day? We won't ask.")}</Quip>
        </>
      )
    })
  }

  if (recap.topStations.length) {
    const [station] = recap.topStations
    chapters.push({
      title: t('Tuned in'),
      accent: '248 113 113',
      needle: total * 0.93,
      label: <CoverLabel src={station.track.artworkUrl} />,
      ring: t('LIVE · {title} · ', { title: station.track.title.toUpperCase() }),
      content: (
        <>
          <Rise>
            <Kicker>
              <span className="inline-flex items-center gap-2">
                <Radio size={13} /> {t('Your top station')}
              </span>
            </Kicker>
          </Rise>
          <Rise delay={0.2}>
            <Headline className="mt-4 line-clamp-2">{station.track.title}</Headline>
          </Rise>
          <Chips>
            <Chip tone="gold">{t('{duration} of live radio', { duration: durationText(recap.radioMinutes) })}</Chip>
          </Chips>
          <Quip>{t('Old school. Respect.')}</Quip>
        </>
      )
    })
  }

  chapters.push({
    title: t('That’s a wrap'),
    accent: '250 204 21',
    // The record ends where your year peaked: your #1.
    song: top?.track,
    needle: null,
    final: true,
    burst: true,
    intro: 'spin-down',
    cover: headliner?.artworkUrl,
    label: null,
    content: null
  })

  return chapters.map((chapter, i) => ({ ...chapter, code: String(i + 1) }))
}

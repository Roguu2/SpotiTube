import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Car,
  ChevronDown,
  CloudRain,
  Coffee,
  Compass,
  Disc3,
  Film,
  Flame,
  Gamepad2,
  Guitar,
  Headphones,
  Heart,
  LoaderCircle,
  Moon,
  Music2,
  PartyPopper,
  Play,
  Plus,
  Radio,
  RotateCw,
  Search,
  Shuffle,
  Sparkles,
  Star,
  Sun,
  Volume2,
  X,
  Zap
} from 'lucide-react'
import type { DiscoverCategory } from '@core/ipc'
import type { UnifiedPlaylist } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { useDiscoverStore } from '@/store/useDiscoverStore'
import {
  curateDiscover,
  timeOfDayBucket,
  type DiscoverIconName,
  type StyledCategory,
  type TimeBucket
} from '@/lib/discoverCurated'
import { cx } from '@/lib/format'
import { t } from '@/i18n'

function CategoryIcon({ name, size = 18, className }: { name: DiscoverIconName; size?: number; className?: string }): ReactNode {
  switch (name) {
    case 'sparkles':
      return <Sparkles size={size} className={className} />
    case 'flame':
      return <Flame size={size} className={className} />
    case 'guitar':
      return <Guitar size={size} className={className} />
    case 'zap':
      return <Zap size={size} className={className} />
    case 'heart':
      return <Heart size={size} className={className} />
    case 'compass':
      return <Compass size={size} className={className} />
    case 'volume':
      return <Volume2 size={size} className={className} />
    case 'music':
      return <Music2 size={size} className={className} />
    case 'film':
      return <Film size={size} className={className} />
    case 'coffee':
      return <Coffee size={size} className={className} />
    case 'sun':
      return <Sun size={size} className={className} />
    case 'star':
      return <Star size={size} className={className} />
    case 'disc':
      return <Disc3 size={size} className={className} />
    case 'radio':
      return <Radio size={size} className={className} />
    case 'headphones':
      return <Headphones size={size} className={className} />
    case 'party':
      return <PartyPopper size={size} className={className} />
    case 'car':
      return <Car size={size} className={className} />
    case 'moon':
      return <Moon size={size} className={className} />
    case 'rain':
      return <CloudRain size={size} className={className} />
    case 'gamepad':
      return <Gamepad2 size={size} className={className} />
  }
}

const TIME_HEADLINES: Record<TimeBucket, { title: () => string; subtitle: () => string }> = {
  morning: { title: () => t('For this morning'), subtitle: () => t('Fresh picks to ease into the day') },
  afternoon: { title: () => t('For your afternoon'), subtitle: () => t('Steady energy and easy focus') },
  evening: { title: () => t('For tonight'), subtitle: () => t('Unwind, cook, or turn it up') },
  night: { title: () => t('Late-night vibes'), subtitle: () => t('Soft grooves and midnight listening') }
}

/**
 * Editorial Discover hub: a Bento hero with Vibe Roulette + time-of-day picks,
 * an interactive mood ribbon, a live spotlight shelf for the chosen vibe, and
 * art-directed cards for the most popular, approachable genres.
 */
export function DiscoverView() {
  const categories = useDiscoverStore((s) => s.categories)
  const status = useDiscoverStore((s) => s.categoriesStatus)
  const selected = useDiscoverStore((s) => s.selected)
  const starting = useDiscoverStore((s) => s.starting)
  const lastPick = useDiscoverStore((s) => s.lastPick)
  const loadCategories = useDiscoverStore((s) => s.loadCategories)
  const select = useDiscoverStore((s) => s.select)
  const surprise = useDiscoverStore((s) => s.surprise)

  const [moreOpen, setMoreOpen] = useState(false)
  const [genreFilter, setGenreFilter] = useState('')
  const spotlightRef = useRef<HTMLElement>(null)

  useEffect(() => {
    void loadCategories()
  }, [loadCategories])

  const hour = new Date().getHours()
  const bucket = timeOfDayBucket(hour)
  const curated = useMemo(() => curateDiscover(categories, hour), [categories, hour])
  const allStyled = useMemo(
    () => [...curated.moods, ...curated.popularGenres, ...curated.moreGenres],
    [curated]
  )
  const selectedItem = allStyled.find((s) => s.category.id === selected) ?? null
  const surprising = starting?.startsWith('surprise:') ?? false

  const pickCategory = (id: string | null): void => {
    select(id)
    if (id) {
      window.requestAnimationFrame(() => {
        spotlightRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      })
    }
  }

  const filteredMore = useMemo(() => {
    const q = genreFilter.trim().toLowerCase()
    if (!q) return curated.moreGenres
    return curated.moreGenres.filter((item) => item.category.title.toLowerCase().includes(q))
  }, [curated.moreGenres, genreFilter])

  return (
    <div className="px-8 pt-6 pb-14">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-spotify uppercase">{t('Curated listening')}</p>
          <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-zinc-50">{t('Discover')}</h1>
        </div>
        <p className="max-w-md text-[13.5px] text-zinc-400">
          {t('Popular genres, everyday moods, and instant mixes — pick a vibe or spin the roulette.')}
        </p>
      </header>

      {/* ── Bento Hero: Vibe Roulette + Time-of-Day Spotlight ─────────────── */}
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#121218] p-6 shadow-2xl shadow-black/40">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-spotify/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 size-72 rounded-full bg-ytmusic/20 blur-3xl"
          />
          <div className="relative flex h-full flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-zinc-200 backdrop-blur-md">
                  <Sparkles size={12} className="text-spotify" />
                  {t('Vibe roulette')}
                </span>
                <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-white">
                  {lastPick ? lastPick.playlist.name : t('Not sure what to play?')}
                </h2>
                <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-zinc-300/85">
                  {lastPick
                    ? t('Now spinning from {category} — spin again anytime for a fresh mix.', {
                        category: lastPick.category.title
                      })
                    : t('Spin up a shuffled playlist from the best popular moods and genres in one click.')}
                </p>
              </div>
              {lastPick?.playlist.artworkUrl && (
                <Artwork
                  src={lastPick.playlist.artworkUrl}
                  alt={lastPick.playlist.name}
                  rounded="xl"
                  className="hidden size-24 shrink-0 shadow-2xl shadow-black/60 ring-1 ring-white/15 sm:block"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={status !== 'ready' || surprising}
                onClick={() => void surprise()}
                className="group inline-flex h-11 items-center gap-2.5 rounded-full bg-zinc-50 px-5 text-[14px] font-bold text-zinc-950 shadow-lg shadow-black/40 transition hover:scale-[1.02] hover:bg-white active:scale-[0.98] disabled:opacity-50"
              >
                {surprising ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Shuffle size={17} className="transition-transform duration-300 group-hover:rotate-180" />
                )}
                {lastPick ? t('Spin another') : t('Surprise me')}
              </button>
              {lastPick && (
                <button
                  type="button"
                  onClick={() => pickCategory(lastPick.category.id)}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-white/8 px-4 text-[13px] font-medium text-zinc-200 ring-1 ring-white/10 transition hover:bg-white/14"
                >
                  {t('More from {category}', { category: lastPick.category.title })}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Hero Card: Time-of-day quick vibes */}
        <div className="flex flex-col justify-between rounded-3xl border border-white/8 bg-white/[0.03] p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold tracking-tight text-zinc-100">{TIME_HEADLINES[bucket].title()}</h2>
              <span className="rounded-full bg-white/6 px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
                {t('Right now')}
              </span>
            </div>
            <p className="mt-0.5 text-[12.5px] text-zinc-400">{TIME_HEADLINES[bucket].subtitle()}</p>
          </div>

          {status === 'loading' || status === 'idle' ? (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-white/[0.06]" />
              ))}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {curated.forRightNow.map((item) => {
                const active = item.category.id === selected
                const busy = starting === `surprise:${item.category.id}`
                return (
                  <div
                    key={item.category.id}
                    style={{ background: item.style.gradient }}
                    className={cx(
                      'group relative flex items-center justify-between overflow-hidden rounded-xl px-3 py-2.5 text-left ring-1 ring-white/10 transition hover:brightness-115',
                      active && 'ring-2 ring-white/80'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => pickCategory(active ? null : item.category.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <CategoryIcon name={item.style.icon} size={15} className="shrink-0 text-white/90" />
                      <span className="truncate text-[13px] font-semibold text-white">{item.category.title}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={t('Play {name}', { name: item.category.title })}
                      title={t('Instant shuffle')}
                      disabled={starting !== null}
                      onClick={() => void surprise(item.category)}
                      className="ml-1.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-black/35 text-white opacity-80 transition hover:scale-105 hover:bg-black/55 hover:opacity-100 disabled:opacity-40"
                    >
                      {busy ? <LoaderCircle size={13} className="animate-spin" /> : <Play size={12} fill="currentColor" className="translate-x-px" />}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {status === 'loading' || status === 'idle' ? (
        <DiscoverSkeleton />
      ) : status === 'error' ? (
        <div className="mt-10 flex flex-col items-start gap-3 rounded-2xl bg-white/[0.03] p-6 text-[14px] text-zinc-400 ring-1 ring-white/8">
          {t('Couldn’t reach YouTube Music for moods and genres.')}
          <button
            type="button"
            onClick={() => {
              useDiscoverStore.setState({ categoriesStatus: 'idle' })
              void loadCategories()
            }}
            className="flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-[13px] font-semibold text-white hover:bg-white/15"
          >
            <RotateCw size={13} /> {t('Try again')}
          </button>
        </div>
      ) : (
        <>
          {/* ── Mood Ribbon ─────────────────────────────────────────────────── */}
          {curated.moods.length > 0 && (
            <section className="mt-9" aria-label={t('Moods & moments')}>
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="text-[18px] font-bold tracking-tight text-zinc-100">{t('Moods & moments')}</h2>
                <span className="text-[12px] text-zinc-500">{t('Pick a mood to browse playlists')}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {curated.moods.map((item) => {
                  const active = item.category.id === selected
                  return (
                    <button
                      key={item.category.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => pickCategory(active ? null : item.category.id)}
                      style={active ? { background: item.style.gradient } : undefined}
                      className={cx(
                        'inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition duration-150',
                        active
                          ? 'text-white shadow-lg shadow-black/40 ring-1 ring-white/40'
                          : 'bg-white/[0.05] text-zinc-200 ring-1 ring-white/8 hover:-translate-y-px hover:bg-white/10 hover:text-white'
                      )}
                    >
                      <CategoryIcon
                        name={item.style.icon}
                        size={15}
                        className={active ? 'text-white' : 'text-zinc-400'}
                      />
                      {item.category.title}
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {/* ── Live Spotlight Shelf (appears right here when a vibe is picked) */}
          <AnimatePresence>
            {selectedItem && (
              <motion.section
                ref={spotlightRef}
                key={selectedItem.category.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="relative mt-8 scroll-mt-4 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-6"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 right-10 size-72 rounded-full blur-3xl"
                  style={{ background: selectedItem.style.glow }}
                />
                <CategoryPanel item={selectedItem} onClose={() => pickCategory(null)} />
              </motion.section>
            )}
          </AnimatePresence>

          {/* ── Popular Genres Editorial Bento Grid ─────────────────────────── */}
          {curated.popularGenres.length > 0 && (
            <section className="mt-10" aria-label={t('Popular genres')}>
              <div className="mb-4 flex items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-[20px] font-bold tracking-tight text-zinc-100">{t('Popular genres')}</h2>
                  <p className="mt-0.5 text-[13px] text-zinc-500">
                    {t('Click a genre to explore playlists, or hit Play for an instant shuffle.')}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-3.5">
                {curated.popularGenres.map((item) => (
                  <GenreCard
                    key={item.category.id}
                    item={item}
                    active={item.category.id === selected}
                    busy={starting === `surprise:${item.category.id}`}
                    disabled={starting !== null}
                    onSelect={() => pickCategory(item.category.id === selected ? null : item.category.id)}
                    onQuickPlay={() => void surprise(item.category)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* ── More Genres (collapsible & searchable) ──────────────────────── */}
          {curated.moreGenres.length > 0 && (
            <section className="mt-10 border-t border-white/6 pt-6">
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((o) => !o)}
                className="inline-flex items-center gap-2 rounded-full bg-white/[0.05] px-4 py-2 text-[13px] font-semibold text-zinc-300 ring-1 ring-white/8 transition hover:bg-white/10 hover:text-white"
              >
                {t('More genres & scenes ({count})', { count: curated.moreGenres.length })}
                <ChevronDown size={15} className={cx('transition-transform duration-200', moreOpen && 'rotate-180')} />
              </button>

              {moreOpen && (
                <div className="mt-4 space-y-3">
                  <div className="relative max-w-xs">
                    <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="search"
                      value={genreFilter}
                      onChange={(e) => setGenreFilter(e.target.value)}
                      placeholder={t('Filter genres')}
                      aria-label={t('Filter genres')}
                      className="h-9 w-full rounded-full bg-white/[0.06] pr-3 pl-8 text-[13px] text-zinc-100 ring-1 ring-white/10 outline-none placeholder:text-zinc-500 focus:bg-white/10 focus:ring-white/25 [&::-webkit-search-cancel-button]:hidden"
                    />
                  </div>
                  {filteredMore.length ? (
                    <div className="flex flex-wrap gap-2">
                      {filteredMore.map((item) => {
                        const active = item.category.id === selected
                        return (
                          <button
                            key={item.category.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => pickCategory(active ? null : item.category.id)}
                            className={cx(
                              'rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition',
                              active
                                ? 'bg-zinc-100 text-zinc-950'
                                : 'bg-white/[0.04] text-zinc-300 ring-1 ring-white/8 hover:bg-white/10 hover:text-white'
                            )}
                          >
                            {item.category.title}
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-[13px] text-zinc-500">{t('No genres match that filter.')}</p>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}

function GenreCard({
  item,
  active,
  busy,
  disabled,
  onSelect,
  onQuickPlay
}: {
  item: StyledCategory
  active: boolean
  busy: boolean
  disabled: boolean
  onSelect: () => void
  onQuickPlay: () => void
}) {
  return (
    <div
      style={{ background: item.style.gradient }}
      className={cx(
        'group relative h-[126px] overflow-hidden rounded-2xl p-4 shadow-lg shadow-black/30 ring-1 ring-white/10 transition duration-200 ease-out hover:-translate-y-1 hover:shadow-xl hover:shadow-black/50 hover:brightness-110',
        active && 'ring-2 ring-white'
      )}
    >
      {/* Subtle radial sheen + rotated watermark icon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -left-12 size-36 rounded-full bg-white/12 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-3 -bottom-4 rotate-[-14deg] text-white/15 transition duration-300 group-hover:scale-110 group-hover:rotate-[-6deg] group-hover:text-white/22"
      >
        <CategoryIcon name={item.style.icon} size={82} />
      </div>

      <button type="button" aria-pressed={active} onClick={onSelect} className="relative flex h-full w-full flex-col justify-between text-left">
        <span className="inline-flex size-8 items-center justify-center rounded-xl bg-black/25 text-white/95 backdrop-blur-sm">
          <CategoryIcon name={item.style.icon} size={16} />
        </span>
        <div className="pr-10">
          <div className="truncate text-[17px] font-extrabold tracking-tight text-white">{item.category.title}</div>
          <div className="truncate text-[12px] font-medium text-white/75">{t(item.style.tagline)}</div>
        </div>
      </button>

      <button
        type="button"
        aria-label={t('Play {name}', { name: item.category.title })}
        title={t('Instant shuffle')}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation()
          onQuickPlay()
        }}
        className={cx(
          'absolute right-3.5 bottom-3.5 flex size-9 items-center justify-center rounded-full bg-zinc-50 text-zinc-950 shadow-lg shadow-black/50 transition duration-200 hover:scale-105 hover:bg-white disabled:opacity-50',
          busy ? 'opacity-100' : 'translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100'
        )}
      >
        {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Play size={15} fill="currentColor" className="translate-x-px" />}
      </button>
    </div>
  )
}

function CategoryPanel({ item, onClose }: { item: StyledCategory; onClose: () => void }) {
  const { category, style } = item
  const entry = useDiscoverStore((s) => s.playlists[category.id])
  const starting = useDiscoverStore((s) => s.starting)
  const surprise = useDiscoverStore((s) => s.surprise)
  const loadPlaylists = useDiscoverStore((s) => s.loadPlaylists)

  return (
    <div className="relative">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <span
          style={{ background: style.gradient }}
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg shadow-black/40 ring-1 ring-white/20"
        >
          <CategoryIcon name={style.icon} size={20} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[22px] font-extrabold tracking-tight text-white">{category.title}</h2>
          <p className="text-[12.5px] text-zinc-400">{t(style.tagline)}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            disabled={entry?.status !== 'ready' || starting !== null}
            onClick={() => void surprise(category)}
            className="flex items-center gap-2 rounded-full bg-spotify px-4 py-2 text-[13px] font-bold text-black transition hover:scale-[1.03] hover:bg-spotify-bright disabled:opacity-50 disabled:hover:scale-100"
          >
            {starting === `surprise:${category.id}` ? <LoaderCircle size={15} className="animate-spin" /> : <Shuffle size={15} />}
            {category.group === 'mood' ? t('Play something for this mood') : t('Play something from this genre')}
          </button>
          <button
            type="button"
            aria-label={t('Close')}
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-full bg-white/8 text-zinc-300 transition hover:bg-white/15 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {!entry || entry.status === 'loading' ? (
        <CardSkeleton />
      ) : entry.status === 'error' ? (
        <div className="flex items-center gap-3 text-[14px] text-zinc-400">
          {t('Couldn’t load playlists for {category}.', { category: category.title })}
          <button
            type="button"
            onClick={() => {
              useDiscoverStore.setState((s) => {
                const playlists = { ...s.playlists }
                delete playlists[category.id]
                return { playlists }
              })
              void loadPlaylists(category.id).catch(() => undefined)
            }}
            className="rounded-full bg-white/10 px-3 py-1 text-[12.5px] font-semibold text-white hover:bg-white/15"
          >
            {t('Try again')}
          </button>
        </div>
      ) : entry.playlists.length === 0 ? (
        <p className="text-[14px] text-zinc-500">{t('YouTube Music has no playlists here right now.')}</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-4">
          {entry.playlists.map((playlist) => (
            <DiscoverCard key={playlist.id} category={category} playlist={playlist} />
          ))}
        </div>
      )}
    </div>
  )
}

function DiscoverCard({ category, playlist }: { category: DiscoverCategory; playlist: UnifiedPlaylist }) {
  const starting = useDiscoverStore((s) => s.starting === playlist.id)
  const play = useDiscoverStore((s) => s.play)
  const save = useDiscoverStore((s) => s.save)

  return (
    <div className="group relative rounded-2xl bg-black/25 p-3 ring-1 ring-white/6 transition duration-200 ease-out hover:-translate-y-1 hover:bg-white/[0.07] hover:shadow-xl hover:shadow-black/40">
      <button
        type="button"
        onClick={() => void play(category, playlist)}
        aria-label={t('Play {name}', { name: playlist.name })}
        className="block w-full text-left"
      >
        <div className="relative overflow-hidden rounded-xl shadow-lg shadow-black/40">
          <Artwork
            src={playlist.artworkUrl}
            alt=""
            rounded="lg"
            className="aspect-square w-full transition-transform duration-300 ease-out group-hover:scale-105"
          />
          <span
            className={cx(
              'absolute right-2 bottom-2 flex size-10 items-center justify-center rounded-full bg-spotify text-black shadow-lg shadow-black/50 transition',
              starting ? 'opacity-100' : 'translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100'
            )}
          >
            {starting ? <LoaderCircle size={18} className="animate-spin" /> : <Play size={18} fill="currentColor" className="translate-x-px" />}
          </span>
        </div>
        <div className="mt-2.5 truncate text-[13.5px] font-semibold text-zinc-100">{playlist.name}</div>
        {playlist.description && <div className="line-clamp-2 text-[12px] leading-snug text-zinc-500">{playlist.description}</div>}
      </button>
      <button
        type="button"
        aria-label={t('Save {name} to your library', { name: playlist.name })}
        title={t('Save to your library')}
        onClick={() => void save(playlist)}
        className="absolute top-4 right-4 flex size-7 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur transition group-hover:opacity-100 hover:bg-black/80 focus-visible:opacity-100"
      >
        <Plus size={15} />
      </button>
    </div>
  )
}

function DiscoverSkeleton() {
  return (
    <div className="mt-9 space-y-8" aria-label={t('Loading moods and genres')}>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-10 w-28 animate-pulse rounded-full bg-white/[0.06]" />
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-3.5">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-[126px] animate-pulse rounded-2xl bg-white/[0.06]" />
        ))}
      </div>
    </div>
  )
}

function CardSkeleton() {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-4" aria-label={t('Loading playlists')}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="rounded-2xl bg-black/25 p-3">
          <div className="aspect-square animate-pulse rounded-xl bg-white/[0.06]" />
          <div className="mt-3 h-3.5 w-3/4 animate-pulse rounded bg-white/[0.06]" />
        </div>
      ))}
    </div>
  )
}

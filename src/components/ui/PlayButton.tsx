import { Play } from 'lucide-react'

interface PlayButtonProps {
  /** Screen-reader name; also the tooltip unless `title` says more. */
  label: string
  title?: string
  disabled?: boolean
  onClick: () => void
}

/** The big round green play button at the top of playlists, albums, artists and history. */
export function PlayButton({ label, title, disabled, onClick }: PlayButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title ?? label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-12 shrink-0 items-center justify-center rounded-full bg-spotify text-black shadow-lg shadow-spotify/20 transition hover:scale-105 hover:bg-spotify-bright active:scale-95 disabled:opacity-40 disabled:hover:scale-100"
    >
      <Play size={20} fill="currentColor" className="translate-x-px" />
    </button>
  )
}

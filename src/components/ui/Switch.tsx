import { cx } from '@/lib/format'

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Screen-reader name. */
  label: string
  disabled?: boolean
  className?: string
}

/**
 * On/off switch. Its hover halo also lights up while a surrounding `group` (a whole settings
 * row, say) is hovered, so the row feels like one control.
 */
export function Switch({ checked, onChange, label, disabled = false, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-[background-color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-50',
        checked
          ? 'bg-spotify group-hover:shadow-[0_0_0_4px_rgba(29,185,84,0.18)] hover:shadow-[0_0_0_4px_rgba(29,185,84,0.18)]'
          : 'bg-white/15 group-hover:shadow-[0_0_0_4px_rgba(255,255,255,0.06)] hover:shadow-[0_0_0_4px_rgba(255,255,255,0.06)]',
        className
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform duration-200 ease-out active:scale-90',
          checked && 'translate-x-4'
        )}
      />
    </button>
  )
}

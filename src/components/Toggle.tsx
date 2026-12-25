type ToggleProps = {
  checked: boolean
  label: string
  onChange: (checked: boolean) => void
}

export function Toggle({ checked, label, onChange }: ToggleProps) {
  return (
    <div className="toggle">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        className={checked ? 'on' : ''}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  )
}

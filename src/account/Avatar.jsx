import { publicUrl } from './publicUrl.js'

function initials(name) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

const SIZES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-24 w-24 text-3xl',
}

export function Avatar({ name, imageUrl, size = 'md', className = '' }) {
  const sizeClass = SIZES[size]
  if (imageUrl) {
    return <img src={publicUrl(imageUrl)} alt="" className={`${sizeClass} shrink-0 rounded-full object-cover ${className}`} />
  }
  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-gold font-display font-semibold text-felt-dark ${className}`}
    >
      {initials(name)}
    </span>
  )
}

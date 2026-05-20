import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString()
}

export function statusColor(status: string) {
  switch (status) {
    case 'completed': return 'text-emerald-400'
    case 'running': return 'text-sky-400'
    case 'pending': return 'text-yellow-400'
    case 'failed': return 'text-red-400'
    case 'stopped': return 'text-orange-400'
    default: return 'text-muted-foreground'
  }
}

export function diffStatusColor(status: string) {
  switch (status) {
    case 'new': return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
    case 'removed': return 'bg-red-500/10 border-red-500/30 text-red-400'
    case 'changed': return 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400'
    default: return ''
  }
}

export function osIcon(osGuess: string | null) {
  if (!osGuess) return '💻'
  const lower = osGuess.toLowerCase()
  if (lower.includes('windows')) return '🪟'
  if (lower.includes('linux')) return '🐧'
  if (lower.includes('macos') || lower.includes('mac os') || lower.includes('darwin')) return '🍎'
  if (lower.includes('ios') || lower.includes('iphone')) return '📱'
  if (lower.includes('android')) return '🤖'
  if (lower.includes('router') || lower.includes('cisco')) return '🔌'
  if (lower.includes('freebsd') || lower.includes('openbsd')) return '😈'
  return '💻'
}

/** Browser-side validation and formatting for candidate payloads. */
import { MESSAGE_KINDS } from '../../shared.js'

/** Keep only rows the picker can send and normalize unexpected fields. */
export function normalizeCandidates(value) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  const items = []
  for (const item of value) {
    if (item === null || typeof item !== 'object') continue
    const id = typeof item.id === 'string' ? item.id.trim() : ''
    if (id === '' || seen.has(id)) continue
    seen.add(id)
    items.push({
      id,
      time: typeof item.time === 'string' ? item.time : '',
      sender: typeof item.sender === 'string' ? item.sender : '',
      kind: MESSAGE_KINDS.includes(item.kind) ? item.kind : 'other',
      preview: typeof item.preview === 'string' ? item.preview : '',
    })
  }
  return items
}

/** The dictionary key for one Host candidate failure code. */
export function candidateErrorKey(code) {
  switch (code) {
    case 'dws-missing': return 'picker.error.missing'
    case 'auth-required': return 'picker.error.auth'
    case 'group-missing': return 'picker.error.group'
    case 'timeout': return 'picker.error.timeout'
    default: return 'picker.error.load'
  }
}

export function parseCandidateTime(value) {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (trimmed === '') return undefined
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/u.test(trimmed)
    ? trimmed.replace(' ', 'T')
    : trimmed
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? undefined : date
}

/** Compact local time: time only today, month/day this year, full date older. */
export function formatCandidateTime(value, now = new Date(), locale) {
  const date = parseCandidateTime(value)
  if (date === undefined) return typeof value === 'string' ? value.trim() : ''
  const sameYear = date.getFullYear() === now.getFullYear()
  const sameDay = sameYear
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate()
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(date)
  if (sameDay) return time
  const day = new Intl.DateTimeFormat(locale, {
    year: sameYear ? undefined : 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
  return `${day} ${time}`
}

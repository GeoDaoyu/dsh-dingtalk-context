/**
 * Resolve Tab inside the action menu. The menu settles the focused row on Tab
 * and leaves on Shift+Tab when idle, but a pending submission keeps the panel
 * open, so neither key may run the idle close behavior while locked.
 */
export function menuTabAction({ busy, pending, shiftKey, inItem, disabled }) {
  if (busy || pending) return 'hold'
  if (shiftKey) return 'close'
  if (!inItem) return 'default'
  return disabled ? 'close' : 'activate'
}

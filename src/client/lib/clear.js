/** Browser-side error mapping for the direct group-clear action. */
import { failureText } from './errors.js'

/** The dictionary key for one Host clear failure code. */
export function clearErrorKey(code) {
  switch (code) {
    case 'dws-missing': return 'picker.error.missing'
    case 'auth-required': return 'picker.error.auth'
    case 'group-missing': return 'picker.error.group'
    case 'group-unverified': return 'clear.error.unverified'
    case 'clear-in-progress': return 'clear.error.busy'
    case 'timeout': return 'picker.error.timeout'
    default: return 'clear.error.failed'
  }
}

/** Turn a failed clear request into localized copy plus an optional detail. */
export function clearFailure(error) {
  const raw = error?.detail !== undefined
    ? error.detail
    : error?.expected === true
      ? undefined
      : error?.message
  const detail = raw === undefined ? undefined : failureText(raw)
  return {
    messageKey: clearErrorKey(error?.code),
    detail: detail === '' ? undefined : detail,
  }
}

/** Human text for one Remote failure or thrown error. */
export function failureText(error) {
  if (error !== null && typeof error === 'object') {
    if (typeof error.message === 'string' && error.message !== '') return error.message
    if (typeof error.code === 'string' && error.code !== '') return error.code
  }
  return error === undefined || error === null ? '' : String(error)
}

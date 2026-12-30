import test from 'node:test'
import assert from 'node:assert/strict'
import { clearErrorKey, clearFailure } from '../src/client/lib/clear.js'

test('maps clear failures to localized copy keys', () => {
  assert.equal(clearErrorKey('group-unverified'), 'clear.error.unverified')
  assert.equal(clearErrorKey('clear-in-progress'), 'clear.error.busy')
  assert.equal(clearErrorKey('group-missing'), 'picker.error.group')
  assert.equal(clearErrorKey('auth-required'), 'picker.error.auth')
  assert.equal(clearErrorKey('dws-missing'), 'picker.error.missing')
  assert.equal(clearErrorKey('timeout'), 'picker.error.timeout')
  assert.equal(clearErrorKey('invalid-response'), 'clear.error.failed')
})

test('keeps the localized primary message and only shows useful details', () => {
  assert.deepEqual(clearFailure({ code: 'clear-in-progress' }), {
    messageKey: 'clear.error.busy',
    detail: undefined,
  })
  assert.deepEqual(clearFailure({ code: 'dws-failed', detail: 'permission denied' }), {
    messageKey: 'clear.error.failed',
    detail: 'permission denied',
  })
  assert.deepEqual(clearFailure(Object.assign(new Error('offline'), { code: 'invalid-response' })), {
    messageKey: 'clear.error.failed',
    detail: 'offline',
  })
  assert.deepEqual(clearFailure({ code: 'x', expected: true, detail: '' }), {
    messageKey: 'clear.error.failed',
    detail: undefined,
  })
})

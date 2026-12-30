import test from 'node:test'
import assert from 'node:assert/strict'
import { menuTabAction } from '../src/client/lib/menuTab.js'

test('keeps the action menu open on Tab and Shift+Tab while busy or locked', () => {
  for (const locked of [{ busy: true, pending: false }, { busy: false, pending: true }]) {
    assert.equal(menuTabAction({ ...locked, shiftKey: false, inItem: true, disabled: true }), 'hold')
    assert.equal(menuTabAction({ ...locked, shiftKey: true, inItem: true, disabled: false }), 'hold')
    assert.equal(menuTabAction({ ...locked, shiftKey: false, inItem: false, disabled: false }), 'hold')
  }
})

test('keeps native menu Tab semantics when idle', () => {
  const idle = { busy: false, pending: false }
  assert.equal(menuTabAction({ ...idle, shiftKey: true, inItem: true, disabled: false }), 'close')
  assert.equal(menuTabAction({ ...idle, shiftKey: false, inItem: true, disabled: true }), 'close')
  assert.equal(menuTabAction({ ...idle, shiftKey: false, inItem: true, disabled: false }), 'activate')
  assert.equal(menuTabAction({ ...idle, shiftKey: false, inItem: false, disabled: false }), 'default')
})

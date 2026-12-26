import test from 'node:test'
import assert from 'node:assert/strict'
import { placeConfirmPanel } from '../src/client/lib/placement.js'

const viewport = { width: 800, height: 600 }
const panel = { width: 280, height: 100 }

test('opens above the composer trigger when it fits', () => {
  const trigger = { left: 100, top: 500, bottom: 528 }
  assert.deepEqual(placeConfirmPanel(trigger, panel, viewport, 6, 12), { top: 394, left: 100 })
})

test('opens below when only below has room', () => {
  const trigger = { left: 100, top: 60, bottom: 88 }
  assert.deepEqual(placeConfirmPanel(trigger, panel, viewport, 6, 12), { top: 94, left: 100 })
})

test('clamps the left edge inside the viewport margin', () => {
  const trigger = { left: 700, top: 500, bottom: 528 }
  assert.equal(placeConfirmPanel(trigger, panel, viewport, 6, 12).left, 508)
})

test('clamps to the margin when neither side of the viewport fits the panel', () => {
  const trigger = { left: 0, top: 50, bottom: 78 }
  assert.deepEqual(
    placeConfirmPanel(trigger, { width: 300, height: 300 }, { width: 200, height: 200 }, 6, 12),
    { top: 12, left: 12 },
  )
})

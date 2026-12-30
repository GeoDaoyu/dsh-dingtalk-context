import test from 'node:test'
import assert from 'node:assert/strict'
import { PANEL_WIDTH } from '../src/client/constants.js'
import { placeDingtalkMenu } from '../src/client/lib/placement.js'

const viewport = { width: 800, height: 600 }
const panelHeight = 180

test('opens above the composer trigger when it fits', () => {
  const trigger = { left: 100, top: 500, bottom: 528 }
  assert.deepEqual(placeDingtalkMenu(trigger, panelHeight, viewport), { top: 314, left: 100 })
})

test('opens below when only below has room', () => {
  const trigger = { left: 100, top: 60, bottom: 88 }
  assert.deepEqual(placeDingtalkMenu(trigger, panelHeight, viewport), { top: 94, left: 100 })
})

test('clamps the left edge inside the viewport margin', () => {
  const trigger = { left: 700, top: 500, bottom: 528 }
  assert.equal(placeDingtalkMenu(trigger, panelHeight, viewport).left, 800 - 12 - PANEL_WIDTH)
})

test('clamps the left edge for a wider candidate panel', () => {
  const trigger = { left: 700, top: 500, bottom: 528 }
  assert.equal(placeDingtalkMenu(trigger, panelHeight, viewport, 320).left, 468)
})

test('clamps to the margin when neither side of the viewport fits the panel', () => {
  const trigger = { left: 0, top: 50, bottom: 78 }
  assert.deepEqual(
    placeDingtalkMenu(trigger, 300, { width: 200, height: 200 }),
    { top: 12, left: 12 },
  )
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { ACTIONS } from '../src/client/actions.js'
import { messages } from '../src/client/messages.js'

for (const language of ['zh', 'en']) {
  test(`${language} has label, hint, and prompt for every action`, () => {
    const copy = messages[language]
    for (const { id } of ACTIONS) {
      for (const suffix of ['', '.hint', '.prompt']) {
        const key = `${id}${suffix}`
        assert.equal(typeof copy[key], 'string', `${language}.${key}`)
        assert.notEqual(copy[key].trim(), '', `${language}.${key}`)
      }
    }
  })
}

import test from 'node:test'
import assert from 'node:assert/strict'
import { ACTIONS } from '../src/client/actions.js'
import { messages } from '../src/client/messages.js'
import { GROUP_NAME, MESSAGE_KINDS } from '../src/shared.js'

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

  test(`${language} has non-empty copy for every dictionary key`, () => {
    for (const [key, value] of Object.entries(messages[language])) {
      assert.equal(typeof value, 'string', `${language}.${key}`)
      assert.notEqual(value.trim(), '', `${language}.${key}`)
    }
  })

  test(`${language} names every candidate kind`, () => {
    for (const kind of MESSAGE_KINDS) {
      const key = `kind.${kind}`
      assert.equal(typeof messages[language][key], 'string', `${language}.${key}`)
      assert.notEqual(messages[language][key].trim(), '', `${language}.${key}`)
    }
  })

  test(`${language} prompts name the fixed group`, () => {
    assert.ok(messages[language]['read.prompt'].includes(GROUP_NAME))
    assert.ok(messages[language]['return.prompt'].includes(GROUP_NAME))
  })
}

test('both languages define the same dictionary keys', () => {
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages.zh).sort())
})

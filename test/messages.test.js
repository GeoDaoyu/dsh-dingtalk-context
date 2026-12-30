import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ACTIONS } from '../src/client/actions.js'
import { messages } from '../src/client/messages.js'
import { GROUP_NAME, MESSAGE_KINDS } from '../src/shared.js'

for (const language of ['zh', 'en']) {
  test(`${language} has the copy each action renders`, () => {
    const copy = messages[language]
    for (const action of ACTIONS) {
      assert.equal(typeof copy[action.id], 'string', `${language}.${action.id}`)
      assert.notEqual(copy[action.id].trim(), '', `${language}.${action.id}`)
      if (action.hint === true) {
        const key = `${action.id}.hint`
        assert.equal(typeof copy[key], 'string', `${language}.${key}`)
        assert.notEqual(copy[key].trim(), '', `${language}.${key}`)
      }
      if (action.submits === 'prompt') {
        const key = `${action.id}.prompt`
        assert.equal(typeof copy[key], 'string', `${language}.${key}`)
        assert.notEqual(copy[key].trim(), '', `${language}.${key}`)
      } else {
        assert.equal(copy[`${action.id}.prompt`], undefined, `${language}.${action.id} is not a prompt`)
      }
    }
  })

  test(`${language} has non-empty copy for every dictionary key`, () => {
    for (const [key, value] of Object.entries(messages[language])) {
      assert.equal(typeof value, 'string', `${language}.${key}`)
      assert.notEqual(value.trim(), '', `${language}.${key}`)
    }
    assert.equal(typeof messages[language].finish, 'string', `${language}.finish`)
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
    assert.ok(messages[language]['clear.body'].includes(GROUP_NAME))
  })
}

test('both languages define the same dictionary keys', () => {
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages.zh).sort())
})

test('the menu leads with reading and keeps return and clear as equal peers', () => {
  assert.deepEqual(ACTIONS.map(action => [action.id, action.emphasis]), [
    ['read', 'primary'],
    ['return', 'peer'],
    ['clear', 'peer'],
  ])
  assert.equal(ACTIONS.find(action => action.id === 'read').submits, 'prompt')
  assert.equal(ACTIONS.find(action => action.id === 'return').submits, 'prompt')
  assert.equal(ACTIONS.find(action => action.id === 'clear').submits, 'clear')
})

test('the fixed group is named in both plugin descriptions and READMEs', () => {
  for (const file of ['package.json', 'locale/zh.json', 'locale/en.json', 'README.md', 'README.en.md']) {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
    assert.ok(text.includes(GROUP_NAME), file)
  }
})

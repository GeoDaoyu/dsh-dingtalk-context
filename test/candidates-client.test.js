import test from 'node:test'
import assert from 'node:assert/strict'
import { candidateErrorKey, formatCandidateTime, normalizeCandidates } from '../src/client/lib/candidates.js'
import { buildReadPrompt } from '../src/client/lib/readPrompt.js'
import { messages } from '../src/client/messages.js'

test('normalizes candidate rows and drops unusable entries', () => {
  const items = normalizeCandidates([
    { id: 'one', time: '2026-12-29T10:00:00Z', sender: 'Me', kind: 'merge', preview: 'record' },
    { id: 'one', preview: 'duplicate' },
    { id: 'two', kind: 'unexpected', sender: 42, time: null, preview: null },
    { id: '', preview: 'missing id' },
    null,
  ])
  assert.deepEqual(items, [
    { id: 'one', time: '2026-12-29T10:00:00Z', sender: 'Me', kind: 'merge', preview: 'record' },
    { id: 'two', time: '', sender: '', kind: 'other', preview: '' },
  ])
})

test('maps candidate failures to localized copy keys', () => {
  assert.equal(candidateErrorKey('dws-missing'), 'picker.error.missing')
  assert.equal(candidateErrorKey('auth-required'), 'picker.error.auth')
  assert.equal(candidateErrorKey('group-missing'), 'picker.error.group')
  assert.equal(candidateErrorKey('timeout'), 'picker.error.timeout')
  assert.equal(candidateErrorKey('anything-else'), 'picker.error.load')
})

test('formats same-day, same-year, and older candidate times', () => {
  const now = new Date(2026, 11, 29, 20, 0)
  const today = formatCandidateTime('2026-12-29 18:50:00', now, 'en-US')
  const earlier = formatCandidateTime('2026-12-01 18:50:00', now, 'en-US')
  const older = formatCandidateTime('2025-12-01 18:50:00', now, 'en-US')
  assert.match(today, /6:50/u)
  assert.doesNotMatch(today, /Dec|2026/u)
  assert.match(earlier, /Dec/u)
  assert.doesNotMatch(earlier, /2026/u)
  assert.match(older, /2025/u)
  assert.equal(formatCandidateTime('not a date', now, 'en-US'), 'not a date')
})

test('builds a read prompt from every selected message', () => {
  const t = key => messages.zh[key] ?? key
  const prompt = buildReadPrompt(t, [
    { id: 'm-1', time: '2026-12-29T10:00:00Z', sender: '张三', kind: 'merge', preview: '发布讨论' },
    { id: 'm-2', time: '', sender: '', kind: 'other', preview: '' },
  ])
  assert.ok(prompt.startsWith(messages.zh['read.prompt']))
  assert.ok(prompt.includes(messages.zh['read.selected']))
  assert.match(prompt, /m-1/u)
  assert.match(prompt, /发布讨论/u)
  assert.match(prompt, /合并聊天记录/u)
  assert.match(prompt, /m-2/u)
  assert.doesNotMatch(prompt, /张三/u)
  assert.match(prompt, /无文本预览/u)
})

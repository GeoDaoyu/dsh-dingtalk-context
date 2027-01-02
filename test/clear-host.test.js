import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { clearMessages } from '../src/host/clear.js'

const GROUP = 'DSH 任务上下文'

function searchResult(chats, extra = {}) {
  return JSON.stringify({
    chats,
    complete: true,
    partial: false,
    truncatedByPageLimit: false,
    failures: [],
    failedCount: 0,
    ...extra,
  })
}

function messageList(messages, extra = {}) {
  return JSON.stringify({
    messages,
    complete: true,
    partial: false,
    hasMore: false,
    truncated: false,
    failures: [],
    failedCount: 0,
    ...extra,
  })
}

const notInConversation = JSON.stringify({
  error: {
    message: 'user is not in conversation',
    reason: 'business_error',
    server_error_code: '1001',
  },
})

const exact = { name: GROUP, title: GROUP, openConversationId: 'cid-target' }
const fuzzy = { name: `${GROUP} 2`, title: `${GROUP} 2`, openConversationId: 'cid-other' }

test('resolves the exact group, then clears it with explicit confirmation', async () => {
  const calls = []
  const result = await clearMessages({
    executable: '/fake/dws',
    runner: async (_executable, args) => {
      calls.push(args)
      if (args[1] === '+chat-search') {
        return { exitCode: 0, stderr: '', stdout: searchResult([fuzzy, exact]) }
      }
      return { exitCode: 0, stderr: '', stdout: JSON.stringify({ success: true, result: [] }) }
    },
  })
  assert.deepEqual(result, { ok: true, value: { group: GROUP } })
  assert.deepEqual(calls, [
    ['chat', '+chat-search', '--query', GROUP, '--page-all', '--format', 'json'],
    ['chat', '+conversation-clear-messages', '--conversation-id', 'cid-target', '--yes', '--format', 'json'],
  ])
})

test('matches the exact group when chat search highlights the query', async () => {
  const calls = []
  const highlighted = {
    ...exact,
    name: '<red>DSH</red> 任务<red>上下文</red>',
    title: '<red>DSH 任务上下文</red>',
  }
  const highlightedFuzzy = {
    ...fuzzy,
    name: '<red>DSH 任务上下文</red> 2',
    title: '<red>DSH 任务上下文</red> 2',
  }
  const result = await clearMessages({
    executable: '/fake/dws',
    runner: async (_executable, args) => {
      calls.push(args)
      if (args[1] === '+chat-search') {
        return { exitCode: 0, stderr: '', stdout: searchResult([highlightedFuzzy, highlighted]) }
      }
      return { exitCode: 0, stderr: '', stdout: JSON.stringify({ success: true, result: [] }) }
    },
  })
  assert.deepEqual(result, { ok: true, value: { group: GROUP } })
  assert.deepEqual(calls[1], [
    'chat', '+conversation-clear-messages', '--conversation-id', 'cid-target', '--yes', '--format', 'json',
  ])
})

test('treats an already empty conversation as cleared on a repeat', async () => {
  const calls = []
  const result = await clearMessages({
    executable: '/fake/dws',
    runner: async (_executable, args) => {
      calls.push(args)
      if (args[1] === '+chat-search') {
        return { exitCode: 0, stderr: '', stdout: searchResult([exact]) }
      }
      if (args[1] === '+conversation-clear-messages') {
        return { exitCode: 1, stderr: notInConversation, stdout: '' }
      }
      if (args[1] === '+chat-messages') {
        return { exitCode: 0, stderr: '', stdout: messageList([]) }
      }
      throw new Error(`unexpected command: ${args.join(' ')}`)
    },
  })
  assert.deepEqual(result, { ok: true, value: { group: GROUP, empty: true } })
  assert.deepEqual(calls, [
    ['chat', '+chat-search', '--query', GROUP, '--page-all', '--format', 'json'],
    ['chat', '+conversation-clear-messages', '--conversation-id', 'cid-target', '--yes', '--format', 'json'],
    ['chat', '+chat-messages', '--group', 'cid-target', '--limit', '1', '--no-reactions', '--format', 'json'],
  ])
})

test('keeps the not-in-conversation error unless the conversation is confirmed empty', async () => {
  for (const [label, listed] of [
    ['messages remain', messageList([{ messageId: 'message-1' }])],
    ['listing incomplete', messageList([], { complete: false })],
    ['listing partial', messageList([], { partial: true })],
  ]) {
    const result = await clearMessages({
      executable: '/fake/dws',
      runner: async (_executable, args) => {
        if (args[1] === '+chat-search') {
          return { exitCode: 0, stderr: '', stdout: searchResult([exact]) }
        }
        if (args[1] === '+conversation-clear-messages') {
          return { exitCode: 1, stderr: notInConversation, stdout: '' }
        }
        if (args[1] === '+chat-messages') {
          return { exitCode: 0, stderr: '', stdout: listed }
        }
        if (args[0] === 'auth') {
          return { exitCode: 0, stderr: '', stdout: JSON.stringify({ authenticated: true }) }
        }
        throw new Error(`unexpected command: ${args.join(' ')}`)
      },
    })
    assert.equal(result.ok, false, label)
    assert.equal(result.code, 'dws-failed', label)
    assert.equal(result.detail, 'user is not in conversation', label)
  }
})

test('refuses to choose between duplicate exact group names', async () => {
  let clearCalls = 0
  const result = await clearMessages({
    executable: '/fake/dws',
    runner: async (_executable, args) => {
      if (args[1] === '+chat-search') {
        return {
          exitCode: 0,
          stderr: '',
          stdout: searchResult([exact, { ...exact, openConversationId: 'cid-second' }]),
        }
      }
      clearCalls += 1
      return { exitCode: 0, stderr: '', stdout: '{"success":true}' }
    },
  })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'group-missing')
  assert.equal(clearCalls, 0)
})

test('does not clear when the group search is missing or incomplete', async () => {
  const missing = await clearMessages({
    executable: '/fake/dws',
    runner: async () => ({ exitCode: 0, stderr: '', stdout: searchResult([]) }),
  })
  assert.equal(missing.code, 'group-missing')

  for (const extra of [
    { complete: false },
    { partial: true },
    { truncatedByPageLimit: true },
    { failures: [{ message: 'page failed' }] },
    { failedCount: 1 },
  ]) {
    let clearCalls = 0
    const result = await clearMessages({
      executable: '/fake/dws',
      runner: async (_executable, args) => {
        if (args[1] === '+chat-search') {
          return { exitCode: 0, stderr: '', stdout: searchResult([exact], extra) }
        }
        clearCalls += 1
        return { exitCode: 0, stderr: '', stdout: '{"success":true}' }
      },
    })
    assert.equal(result.code, 'group-unverified', JSON.stringify(extra))
    assert.equal(clearCalls, 0, JSON.stringify(extra))
  }
})

test('rejects an exact group without a conversation id and malformed responses', async () => {
  const noId = await clearMessages({
    executable: '/fake/dws',
    runner: async () => ({
      exitCode: 0,
      stderr: '',
      stdout: searchResult([{ name: GROUP, title: GROUP }]),
    }),
  })
  assert.equal(noId.code, 'invalid-response')

  const malformed = await clearMessages({
    executable: '/fake/dws',
    runner: async () => ({ exitCode: 0, stderr: '', stdout: 'not json' }),
  })
  assert.equal(malformed.code, 'invalid-response')
})

test('reports sign-in and timeout failures without calling clear', async () => {
  const authCalls = []
  const auth = await clearMessages({
    executable: '/fake/dws',
    runner: async (_executable, args) => {
      authCalls.push(args)
      if (args[1] === '+chat-search') {
        return { exitCode: 1, stderr: JSON.stringify({ error: { message: 'token expired' } }), stdout: '' }
      }
      return { exitCode: 0, stderr: '', stdout: '{"authenticated":false}' }
    },
  })
  assert.equal(auth.code, 'auth-required')
  assert.deepEqual(authCalls[1], ['auth', 'status', '--readonly', '--format', 'json'])

  const timeout = await clearMessages({
    executable: '/fake/dws',
    runner: async () => ({ exitCode: null, stderr: '', stdout: '', timedOut: true }),
  })
  assert.equal(timeout.code, 'timeout')
})

test('maps clear command failures and unconfirmed results distinctly', async () => {
  const runWithClear = clearResult => clearMessages({
    executable: '/fake/dws',
    runner: async (_executable, args) => {
      if (args[1] === '+chat-search') {
        return { exitCode: 0, stderr: '', stdout: searchResult([exact]) }
      }
      return clearResult
    },
  })

  const failed = await runWithClear({
    exitCode: 0,
    stderr: '',
    stdout: JSON.stringify({ success: false, error: { message: 'permission denied' } }),
  })
  assert.equal(failed.code, 'dws-failed')
  assert.equal(failed.detail, 'permission denied')

  const noJson = await runWithClear({ exitCode: 0, stderr: '', stdout: 'error: unknown' })
  assert.equal(noJson.code, 'invalid-response')

  const timedOut = await runWithClear({ exitCode: null, stderr: '', stdout: '', timedOut: true })
  assert.equal(timedOut.code, 'timeout')
})

test('reports a missing installed executable', async () => {
  const result = await clearMessages({
    home: join(tmpdir(), `ddc-clear-no-dws-${process.pid}`),
  })
  assert.equal(result.code, 'dws-missing')
})

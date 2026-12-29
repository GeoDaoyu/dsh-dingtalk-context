import test from 'node:test'
import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  classifyMessage, cleanInline, findDwsCandidates, firstJsonValue, normalizeMessages, readCandidates,
} from '../src/host/candidates.js'

test('classifies merged, forwarded, and ordinary message shapes', () => {
  assert.equal(classifyMessage({ messageType: 'merge' }), 'merge')
  assert.equal(classifyMessage({ messageType: 'chatRecord', forwarded: [] }), 'merge')
  assert.equal(classifyMessage({ messageType: 'text', forwarded: true }), 'forward')
  assert.equal(classifyMessage({ messageType: 'forward' }), 'forward')
  assert.equal(classifyMessage({ messageType: 'text' }), 'text')
  assert.equal(classifyMessage({ messageType: 'markdown' }), 'markdown')
  assert.equal(classifyMessage({ messageType: 'file' }), 'file')
  assert.equal(classifyMessage({ messageType: 'picture' }), 'image')
  assert.equal(classifyMessage({ messageType: 'something-new' }), 'other')
})

test('normalizes messages, previews, duplicates, ordering, and limits', () => {
  const items = normalizeMessages([
    {
      messageId: 'new',
      createTime: '2026-12-29T10:00:00+08:00',
      sender: '我',
      messageType: 'text',
      text: 'Hello\nworld',
    },
    {
      messageId: 'old',
      createTime: '2026-12-28T10:00:00+08:00',
      sender: '我',
      messageType: 'merge',
      text: { title: '聊天记录', description: '一段摘要' },
    },
    {
      messageId: 'new',
      createTime: '2026-12-29T10:00:00+08:00',
      messageType: 'text',
      text: 'duplicate',
    },
    {
      messageId: 'file',
      createTime: '2026-12-28T12:00:00+08:00',
      messageType: 'file',
      resourceRefs: [{ fileName: 'report.pdf' }],
    },
    { createTime: '2026-12-29T10:00:00+08:00', messageType: 'text', text: 'no id' },
  ], 2)
  assert.deepEqual(items, [
    { id: 'new', time: '2026-12-29T10:00:00+08:00', sender: '我', kind: 'text', preview: 'Hello world' },
    { id: 'file', time: '2026-12-28T12:00:00+08:00', sender: '', kind: 'file', preview: 'report.pdf' },
  ])
})

test('keeps API order when timestamps cannot be compared', () => {
  const items = normalizeMessages([
    { messageId: 'first', createTime: '', messageType: 'text', text: 'one' },
    { messageId: 'second', createTime: '', messageType: 'text', text: 'two' },
  ])
  assert.deepEqual(items.map(item => item.id), ['first', 'second'])
})

test('turns resource placeholders into clean previews', () => {
  const items = normalizeMessages([
    {
      messageId: 'image',
      createTime: '2026-12-29 20:31:24',
      messageType: 'image',
      text: '[图片消息](mediaId=$asset)',
      sender: '我',
    },
    {
      messageId: 'file',
      createTime: '2026-12-29 20:30:00',
      messageType: 'file',
      text: '[文件](fileId=$asset)',
      resourceRefs: [{ fileName: 'report.pdf' }],
      sender: '我',
    },
    {
      messageId: 'record',
      createTime: '2026-12-29 20:31:03',
      messageType: 'chatRecord',
      forwarded: [{ messageId: 'a', messageType: 'text', text: 'inside' }],
      text: '我的聊天记录\n我:inside',
      sender: '我',
    },
    {
      messageId: 'voice',
      createTime: '2026-12-29 20:29:00',
      messageType: 'audio',
      text: '这是一条语音\n[语音消息](mediaId=$asset)',
      sender: '我',
    },
  ])
  assert.deepEqual(items.map(item => ({ id: item.id, kind: item.kind, preview: item.preview })), [
    { id: 'image', kind: 'image', preview: '' },
    { id: 'record', kind: 'merge', preview: '我的聊天记录 我:inside' },
    { id: 'file', kind: 'file', preview: 'report.pdf' },
    { id: 'voice', kind: 'audio', preview: '这是一条语音' },
  ])
})

test('bounds inline text and reads the first complete JSON object', () => {
  assert.equal(cleanInline('a\n\nb  c', 20), 'a b c')
  assert.equal(Array.from(cleanInline('abcdef', 4)).length, 4)
  const value = firstJsonValue('update notice\n{"messages":[],"complete":true}\n{"later":true}')
  assert.deepEqual(value, { messages: [], complete: true })
  assert.equal(firstJsonValue('not json'), undefined)
})

test('finds the active profile binary before shared or older cached versions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ddc-dws-'))
  try {
    await writeExecutable(join(root, 'cache', 'dingtalk', 'web', 'dws-1.0.70-darwin-arm64', 'dws'))
    await writeExecutable(join(root, 'cache', 'dingtalk', 'web', 'dws-1.0.71-darwin-arm64', 'dws'))
    await writeExecutable(join(root, 'cache', 'dingtalk', 'dws-1.0.99-darwin-arm64', 'dws'))
    await mkdir(join(root, 'cache', 'dingtalk', 'web', 'unrelated'), { recursive: true })

    const active = await findDwsCandidates({
      home: root,
      env: { DSH_HOME: root, DSH_PROFILE: 'web' },
      platform: 'darwin',
      arch: 'arm64',
    })
    assert.deepEqual(active.map(candidate => candidate.executable), [
      join(root, 'cache', 'dingtalk', 'web', 'dws-1.0.71-darwin-arm64', 'dws'),
      join(root, 'cache', 'dingtalk', 'web', 'dws-1.0.70-darwin-arm64', 'dws'),
      join(root, 'cache', 'dingtalk', 'dws-1.0.99-darwin-arm64', 'dws'),
    ])

    const shared = await findDwsCandidates({
      home: root,
      env: { DSH_HOME: root },
      platform: 'darwin',
      arch: 'arm64',
    })
    assert.deepEqual(shared.map(candidate => candidate.executable), [
      join(root, 'cache', 'dingtalk', 'dws-1.0.99-darwin-arm64', 'dws'),
      join(root, 'cache', 'dingtalk', 'web', 'dws-1.0.71-darwin-arm64', 'dws'),
      join(root, 'cache', 'dingtalk', 'web', 'dws-1.0.70-darwin-arm64', 'dws'),
    ])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

async function writeExecutable(path) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, '#!/bin/sh\n', { mode: 0o755 })
  await chmod(path, 0o755)
}

test('reads candidates through the installed CLI command shape', async () => {
  const calls = []
  const result = await readCandidates({
    executable: '/fake/dws',
    limit: 3,
    runner: async (_executable, args) => {
      calls.push(args)
      return {
        exitCode: 0,
        stderr: '',
        stdout: JSON.stringify({
          complete: true,
          hasMore: true,
          messages: [
            { messageId: 'one', createTime: '2026-12-29T10:00:00+08:00', messageType: 'forward', text: '转发的消息' },
          ],
        }),
      }
    },
  })
  assert.equal(result.ok, true)
  assert.equal(result.value.group, 'DSH 任务上下文')
  assert.equal(result.value.items.length, 1)
  assert.equal(result.value.items[0].kind, 'forward')
  assert.deepEqual(calls[0], [
    'chat', '+chat-messages',
    '--group', 'DSH 任务上下文',
    '--limit', '3',
    '--no-reactions',
    '--format', 'json',
  ])
})

test('marks partial candidate results without dropping readable items', async () => {
  const result = await readCandidates({
    executable: '/fake/dws',
    runner: async () => ({
      exitCode: 0,
      stderr: '',
      stdout: JSON.stringify({
        complete: false,
        hasMore: true,
        partial: true,
        messages: [{ messageId: 'one', messageType: 'text', text: 'still readable' }],
      }),
    }),
  })
  assert.equal(result.ok, true)
  assert.equal(result.value.partial, true)
  assert.equal(result.value.items[0].preview, 'still readable')
})

test('marks an incomplete result that has no further page as partial', async () => {
  const result = await readCandidates({
    executable: '/fake/dws',
    runner: async () => ({
      exitCode: 0,
      stderr: '',
      stdout: JSON.stringify({
        complete: false,
        hasMore: false,
        messages: [{ messageId: 'one', messageType: 'text', text: 'readable' }],
      }),
    }),
  })
  assert.equal(result.ok, true)
  assert.equal(result.value.partial, true)
})

test('maps a missing group without asking auth status', async () => {
  let calls = 0
  const result = await readCandidates({
    executable: '/fake/dws',
    runner: async () => {
      calls += 1
      return {
        exitCode: 3,
        stdout: '',
        stderr: JSON.stringify({
          error: {
            message: '没有找到唯一匹配的群聊',
            details: { type: 'resolution', entityType: 'chat', subtype: 'not_found' },
          },
        }),
      }
    },
  })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'group-missing')
  assert.equal(calls, 1)
})

test('distinguishes an expired sign-in from a command failure', async () => {
  const calls = []
  const result = await readCandidates({
    executable: '/fake/dws',
    runner: async (_executable, args) => {
      calls.push(args)
      if (args[1] === '+chat-messages') {
        return { exitCode: 1, stdout: '', stderr: JSON.stringify({ error: { message: 'token expired' } }) }
      }
      return { exitCode: 0, stdout: JSON.stringify({ authenticated: false }), stderr: '' }
    },
  })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'auth-required')
  assert.deepEqual(calls[1], ['auth', 'status', '--readonly', '--format', 'json'])
})

test('reports timeouts, missing executables, and invalid output distinctly', async () => {
  const timedOut = await readCandidates({
    executable: '/fake/dws',
    runner: async () => ({ exitCode: null, stdout: '', stderr: '', timedOut: true }),
  })
  assert.equal(timedOut.code, 'timeout')

  const invalid = await readCandidates({
    executable: '/fake/dws',
    runner: async () => ({ exitCode: 0, stdout: 'not json', stderr: '' }),
  })
  assert.equal(invalid.code, 'invalid-response')

  const missing = await readCandidates({
    home: join(tmpdir(), `ddc-no-dws-${process.pid}`),
  })
  assert.equal(missing.code, 'dws-missing')
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { apply, candidateResource, clearHandler } from '../index.js'
import { CANDIDATE_PATH, CLEAR_PATH } from '../src/shared.js'

const owner = { principal: { kind: 'owner' } }
const guest = { principal: { kind: 'guest' } }

test('registers owner-only exact candidate and clear routes', () => {
  const routes = []
  const disposers = []
  apply({
    effect(fn) {
      disposers.push(fn())
    },
    webServer: {
      register(route) {
        routes.push(route)
        return () => {}
      },
    },
    logger: { warn() {} },
  })
  assert.equal(routes.length, 2)
  assert.equal(routes[0].kind, 'exact')
  assert.equal(routes[0].path, CANDIDATE_PATH)
  assert.equal(routes[0].auth, 'required')
  assert.equal(typeof routes[0].resource, 'function')
  assert.equal(routes[1].kind, 'exact')
  assert.equal(routes[1].path, CLEAR_PATH)
  assert.equal(routes[1].auth, 'required')
  assert.equal(typeof routes[1].handler, 'function')
  assert.equal(disposers.length, 2)
})

test('candidate resource serves an owner only and returns the reader value', async () => {
  const calls = []
  const resource = candidateResource(async () => {
    calls.push('read')
    return {
      ok: true,
      value: {
        group: 'DSH 任务上下文',
        items: [{ id: 'm-1', time: '', sender: '我', kind: 'text', preview: 'hi' }],
        partial: false,
      },
    }
  })

  const denied = await resource(new Request('http://dsh.test/dingtalk-context/candidates'), guest)
  assert.equal(denied.status, 403)
  assert.equal(calls.length, 0)

  const response = await resource(new Request('http://dsh.test/dingtalk-context/candidates'), owner)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const body = await response.json()
  assert.equal(body.items.length, 1)
  assert.equal(body.group, 'DSH 任务上下文')
  assert.equal(typeof body.fetchedAt, 'string')
})

test('candidate resource exposes reader failures without exposing thrown errors', async () => {
  const failure = await candidateResource(async () => ({ ok: false, code: 'auth-required', detail: 'expired' }))(
    new Request('http://dsh.test/dingtalk-context/candidates'),
    owner,
  )
  assert.equal(failure.status, 502)
  assert.deepEqual(await failure.json(), { error: { code: 'auth-required', detail: 'expired' } })

  const warnings = []
  const thrown = await candidateResource(async () => {
    throw new Error('boom')
  }, (...args) => { warnings.push(args) })(
    new Request('http://dsh.test/dingtalk-context/candidates'),
    owner,
  )
  assert.equal(thrown.status, 500)
  assert.deepEqual(await thrown.json(), { error: { code: 'internal' } })
  assert.equal(warnings.length, 1)
})

function makeRequest({
  method = 'POST',
  body = '{"confirm":true}',
  contentType = 'application/json',
} = {}) {
  const req = Readable.from(body === '' ? [] : [Buffer.from(body)])
  req.method = method
  req.headers = {}
  if (contentType !== undefined) req.headers['content-type'] = contentType
  return req
}

function makeResponse() {
  return {
    statusCode: undefined,
    headers: {},
    body: undefined,
    writableEnded: false,
    writeHead(status, headers) {
      this.statusCode = status
      Object.assign(this.headers, headers)
    },
    end(body) {
      this.body = body
      this.writableEnded = true
    },
  }
}

async function invoke(handler, req, peer = owner) {
  const res = makeResponse()
  await handler(req, res, peer)
  return {
    status: res.statusCode,
    headers: res.headers,
    body: res.body === undefined ? undefined : JSON.parse(res.body),
  }
}

test('clear handler accepts only an owner-confirmed POST JSON request', async () => {
  let calls = 0
  const handler = clearHandler(async () => {
    calls += 1
    return { ok: true, value: { group: 'DSH 任务上下文' } }
  })

  const guest = await invoke(handler, makeRequest(), guestPeer())
  assert.equal(guest.status, 403)
  assert.equal(guest.body.error.code, 'forbidden')

  const method = await invoke(handler, makeRequest({ method: 'GET', body: '' }))
  assert.equal(method.status, 405)
  assert.equal(method.headers.allow, 'POST')

  const media = await invoke(handler, makeRequest({ contentType: 'text/plain' }))
  assert.equal(media.status, 415)

  const unconfirmed = await invoke(handler, makeRequest({ body: '{"confirm":false}' }))
  assert.equal(unconfirmed.status, 400)
  assert.equal(unconfirmed.body.error.code, 'confirmation-required')

  const malformed = await invoke(handler, makeRequest({ body: '{' }))
  assert.equal(malformed.status, 400)
  assert.equal(malformed.body.error.code, 'invalid-json')

  const oversized = await invoke(handler, makeRequest({
    body: JSON.stringify({ confirm: true, padding: 'x'.repeat(300) }),
  }))
  assert.equal(oversized.status, 413)
  assert.equal(calls, 0)
})

function guestPeer() {
  return { principal: { kind: 'guest' } }
}

test('clear handler returns the confirmed result without caching', async () => {
  let calls = 0
  const handler = clearHandler(async () => {
    calls += 1
    return { ok: true, value: { group: 'DSH 任务上下文' } }
  })
  const response = await invoke(handler, makeRequest())
  assert.equal(response.status, 200)
  assert.equal(response.headers['cache-control'], 'no-store')
  assert.equal(response.body.ok, true)
  assert.equal(response.body.group, 'DSH 任务上下文')
  assert.equal(typeof response.body.clearedAt, 'string')
  assert.equal(calls, 1)
})

test('clear handler reports an already empty success distinctly', async () => {
  const handler = clearHandler(async () => ({
    ok: true,
    value: { group: 'DSH 任务上下文', empty: true },
  }))
  const response = await invoke(handler, makeRequest())
  assert.equal(response.status, 200)
  assert.equal(response.body.ok, true)
  assert.equal(response.body.empty, true)
})

test('clear handler exposes clear failures and unexpected errors', async () => {
  const failed = await invoke(clearHandler(async () => ({
    ok: false,
    code: 'auth-required',
    detail: 'expired',
  })), makeRequest())
  assert.equal(failed.status, 502)
  assert.deepEqual(failed.body, { error: { code: 'auth-required', detail: 'expired' } })

  const warnings = []
  const thrown = await invoke(clearHandler(async () => {
    throw new Error('boom')
  }, (...args) => { warnings.push(args) }), makeRequest())
  assert.equal(thrown.status, 500)
  assert.deepEqual(thrown.body, { error: { code: 'internal' } })
  assert.equal(warnings.length, 1)
})

test('clear handler serializes clears and rejects a second in-flight request', async () => {
  let release
  const gate = new Promise(resolve => { release = resolve })
  let started = 0
  const handler = clearHandler(async () => {
    started += 1
    await gate
    return { ok: true, value: { group: 'DSH 任务上下文' } }
  })

  const first = invoke(handler, makeRequest())
  while (started === 0) await new Promise(resolve => setImmediate(resolve))
  const second = await invoke(handler, makeRequest())
  assert.equal(second.status, 409)
  assert.deepEqual(second.body, { error: { code: 'clear-in-progress' } })

  release()
  const finished = await first
  assert.equal(finished.status, 200)
})

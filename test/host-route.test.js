import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, candidateResource } from '../index.js'
import { CANDIDATE_PATH } from '../src/shared.js'

const owner = { principal: { kind: 'owner' } }
const guest = { principal: { kind: 'guest' } }

test('registers one owner-only exact candidate route', () => {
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
  assert.equal(routes.length, 1)
  assert.equal(routes[0].kind, 'exact')
  assert.equal(routes[0].path, CANDIDATE_PATH)
  assert.equal(routes[0].auth, 'required')
  assert.equal(typeof routes[0].resource, 'function')
  assert.equal(disposers.length, 1)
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

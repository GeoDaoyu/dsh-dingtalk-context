/**
 * Host half of dsh-dingtalk-context.
 *
 * Serves the read-only candidate list for the composer picker and the
 * owner-confirmed clear action. Both use the dws executable installed by the
 * DingTalk plugin, scoped to the DSH 任务上下文 group. The browser still sends
 * prompts through the current session; the conversation's agent reads the
 * selected content and sends replies through the installed DingTalk plugin.
 */
import { readCandidates } from './src/host/candidates.js'
import { clearMessages } from './src/host/clear.js'
import { CANDIDATE_PATH, CLEAR_PATH, GROUP_NAME } from './src/shared.js'

/** Only the Web carrier serves the browser picker. */
export const inject = ['webServer']

function json(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

const MAX_CLEAR_BODY = 256

function nodeJson(res, status, value, headers = {}) {
  if (res.writableEnded === true) return
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
    ...headers,
  })
  res.end(body)
}

/** Only an explicit JSON acknowledgement can trigger the destructive route. */
async function readClearConfirmation(req) {
  const contentType = req.headers['content-type']
  const mediaType = typeof contentType === 'string'
    ? contentType.split(';', 1)[0].trim().toLowerCase()
    : ''
  if (mediaType !== 'application/json') {
    return { ok: false, status: 415, code: 'unsupported-media-type' }
  }
  const declaredLength = Number(req.headers['content-length'])
  if (Number.isFinite(declaredLength) && declaredLength > MAX_CLEAR_BODY) {
    return { ok: false, status: 413, code: 'payload-too-large' }
  }
  try {
    const chunks = []
    let received = 0
    for await (const chunk of req) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      received += bytes.byteLength
      if (received > MAX_CLEAR_BODY) {
        return { ok: false, status: 413, code: 'payload-too-large' }
      }
      chunks.push(bytes)
    }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (body === null || typeof body !== 'object' || body.confirm !== true) {
      return { ok: false, status: 400, code: 'confirmation-required' }
    }
    return { ok: true }
  } catch {
    return { ok: false, status: 400, code: 'invalid-json' }
  }
}

/** Build the owner-only candidate resource; the reader is injectable for tests. */
export function candidateResource(read = readCandidates, warn = () => {}) {
  return async (_request, peer) => {
    if (peer?.principal.kind !== 'owner') return json(403, { error: { code: 'forbidden' } })
    let result
    try {
      result = await read()
    } catch (error) {
      warn('dingtalk-context: candidate lookup failed', error)
      return json(500, { error: { code: 'internal' } })
    }
    if (!result.ok) {
      const error = result.detail === undefined
        ? { code: result.code }
        : { code: result.code, detail: result.detail }
      return json(502, { error })
    }
    return json(200, {
      ...result.value,
      fetchedAt: new Date().toISOString(),
    })
  }
}

/**
 * Build the owner-only clear handler. A request without the explicit
 * confirmation body, or arriving while another clear runs, never reaches dws.
 */
export function clearHandler(clear = clearMessages, warn = () => {}) {
  let inFlight = false
  return async (req, res, peer) => {
    if (peer?.principal.kind !== 'owner') {
      nodeJson(res, 403, { error: { code: 'forbidden' } })
      return
    }
    if (req.method !== 'POST') {
      nodeJson(res, 405, { error: { code: 'method-not-allowed' } }, { allow: 'POST' })
      return
    }
    const confirmation = await readClearConfirmation(req)
    if (!confirmation.ok) {
      nodeJson(res, confirmation.status, { error: { code: confirmation.code } })
      return
    }
    if (inFlight) {
      nodeJson(res, 409, { error: { code: 'clear-in-progress' } })
      return
    }
    inFlight = true
    let result
    try {
      result = await clear()
    } catch (error) {
      warn('dingtalk-context: group clear failed', error)
      nodeJson(res, 500, { error: { code: 'internal' } })
      return
    } finally {
      inFlight = false
    }
    if (!result.ok) {
      const error = result.detail === undefined
        ? { code: result.code }
        : { code: result.code, detail: result.detail }
      nodeJson(res, 502, { error })
      return
    }
    nodeJson(res, 200, {
      ok: true,
      group: result.value?.group ?? GROUP_NAME,
      clearedAt: new Date().toISOString(),
      ...(result.value?.empty === true ? { empty: true } : {}),
    })
  }
}

export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: CANDIDATE_PATH,
    auth: 'required',
    resource: candidateResource(
      readCandidates,
      (message, error) => { ctx.logger.warn(message, error) },
    ),
  }), 'dingtalk-context: candidates route')
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: CLEAR_PATH,
    auth: 'required',
    handler: clearHandler(
      clearMessages,
      (message, error) => { ctx.logger.warn(message, error) },
    ),
  }), 'dingtalk-context: clear route')
}

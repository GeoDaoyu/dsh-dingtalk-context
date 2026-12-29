/**
 * Host half of dsh-dingtalk-context.
 *
 * Serves the read-only candidate list for the composer picker. The listing
 * uses the dws executable installed by the DingTalk plugin, scoped to the
 * DSH 任务上下文 group. The browser still sends only session prompts; the
 * conversation's agent reads the selected content and sends replies through
 * the installed DingTalk plugin.
 */
import { readCandidates } from './src/host/candidates.js'
import { CANDIDATE_PATH } from './src/shared.js'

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
}

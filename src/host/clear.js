/**
 * Owner-confirmed clearing of the current user's history in the fixed group.
 *
 * The Host first resolves the group by its exact name and requires a complete
 * search result, so an unverified match is never cleared. It then asks the
 * DingTalk CLI to clear that conversation for the signed-in user only. The
 * browser route requires an explicit confirmation and serializes operations.
 */
import { GROUP_NAME } from '../shared.js'
import {
  classifyCommandFailure, cleanInline, findDws, firstJsonValue, runDws,
} from './candidates.js'

const DWS_TIMEOUT_MS = 20_000
const MAX_DETAIL = 240

function failure(code, detail) {
  const clean = cleanInline(detail, MAX_DETAIL)
  return clean === '' ? { ok: false, code } : { ok: false, code, detail: clean }
}

function searchPayload(value) {
  if (value === null || typeof value !== 'object') return undefined
  if (Array.isArray(value.chats)) return value
  const data = value.data
  if (data !== null && typeof data === 'object' && Array.isArray(data.chats)) return data
  return undefined
}

function isCompleteSearch(payload) {
  return payload.complete === true
    && payload.partial !== true
    && payload.truncatedByPageLimit !== true
    && !(Array.isArray(payload.failures) && payload.failures.length > 0)
    && !(typeof payload.failedCount === 'number' && payload.failedCount > 0)
}

/** Chat search wraps matched query text in <red> highlight tags. */
function plainChatName(value) {
  return typeof value === 'string' ? value.replace(/<\/?red>/gu, '') : ''
}

function exactGroupIds(chats, groupName) {
  const ids = new Set()
  for (const chat of chats) {
    if (chat === null || typeof chat !== 'object') continue
    if (plainChatName(chat.name) !== groupName && plainChatName(chat.title) !== groupName) continue
    const id = typeof chat.openConversationId === 'string' ? chat.openConversationId.trim() : ''
    if (id === '') return undefined
    ids.add(id)
  }
  return ids
}

function commandError(result) {
  for (const text of [result.stderr, result.stdout]) {
    const value = firstJsonValue(text)
    if (value === null || typeof value !== 'object') continue
    const error = value.error
    if (error !== null && typeof error === 'object') return error
  }
  return undefined
}

function isNotInConversationError(error) {
  return error !== null && typeof error === 'object'
    && String(error.server_error_code ?? '') === '1001'
    && typeof error.message === 'string'
    && error.message.trim().toLowerCase() === 'user is not in conversation'
}

function isEmptyMessageList(value) {
  if (value === null || typeof value !== 'object') return false
  const payload = Array.isArray(value.messages)
    ? value
    : value.data !== null && typeof value.data === 'object'
      ? value.data
      : undefined
  if (payload === undefined || !Array.isArray(payload.messages) || payload.messages.length !== 0) return false
  return payload.complete === true
    && payload.partial !== true
    && payload.hasMore !== true
    && payload.truncated !== true
    && !(Array.isArray(payload.failures) && payload.failures.length > 0)
    && !(typeof payload.failedCount === 'number' && payload.failedCount > 0)
}

/**
 * DingTalk answers `user is not in conversation` when the conversation was
 * already cleared. Treat that as success only when a complete message query
 * confirms there is nothing left in the resolved conversation.
 */
async function isAlreadyEmpty(dws, error, conversationId, runner) {
  if (!isNotInConversationError(error)) return false
  const listed = await runner(dws, [
    'chat', '+chat-messages',
    '--group', conversationId,
    '--limit', '1',
    '--no-reactions',
    '--format', 'json',
  ], DWS_TIMEOUT_MS)
  if (listed.timedOut === true || listed.failureCode !== undefined || listed.exitCode !== 0) return false
  return isEmptyMessageList(firstJsonValue(listed.stdout))
}

/**
 * Resolve the fixed group completely, then clear its history for the current
 * user. Every setup, confirmation, and transport failure is an explicit code.
 */
export async function clearMessages({
  groupName = GROUP_NAME,
  executable,
  env = process.env,
  home,
  platform = process.platform,
  arch = process.arch,
  runner = runDws,
} = {}) {
  const dws = executable ?? await findDws({ env, home, platform, arch })
  if (dws === undefined) return failure('dws-missing')

  const search = await runner(dws, [
    'chat', '+chat-search',
    '--query', groupName,
    '--page-all',
    '--format', 'json',
  ], DWS_TIMEOUT_MS)
  if (search.timedOut === true) return failure('timeout')
  if (search.failureCode !== undefined) {
    if (search.failureCode === 'ENOENT' || search.failureCode === 'EACCES') return failure('dws-missing')
    return failure('dws-failed', search.message)
  }
  if (search.exitCode !== 0) return classifyCommandFailure(dws, search, runner)

  const payload = searchPayload(firstJsonValue(search.stdout))
  if (payload === undefined) return failure('invalid-response')
  if (!isCompleteSearch(payload)) return failure('group-unverified')

  const ids = exactGroupIds(payload.chats, groupName)
  if (ids === undefined) return failure('invalid-response')
  if (ids.size === 0) return failure('group-missing')
  if (ids.size > 1) return failure('group-missing')
  const [conversationId] = ids

  const cleared = await runner(dws, [
    'chat', '+conversation-clear-messages',
    '--conversation-id', conversationId,
    '--yes',
    '--format', 'json',
  ], DWS_TIMEOUT_MS)
  if (cleared.timedOut === true) return failure('timeout')
  if (cleared.failureCode !== undefined) {
    if (cleared.failureCode === 'ENOENT' || cleared.failureCode === 'EACCES') return failure('dws-missing')
    return failure('dws-failed', cleared.message)
  }
  if (cleared.exitCode !== 0) {
    if (await isAlreadyEmpty(dws, commandError(cleared), conversationId, runner)) {
      return { ok: true, value: { group: groupName, empty: true } }
    }
    return classifyCommandFailure(dws, cleared, runner)
  }

  const result = firstJsonValue(cleared.stdout)
  if (result === null || typeof result !== 'object') return failure('invalid-response')
  if (result.success !== true) {
    if (await isAlreadyEmpty(dws, result.error, conversationId, runner)) {
      return { ok: true, value: { group: groupName, empty: true } }
    }
    const detail = result.error?.message ?? result.message
    return failure(detail === undefined ? 'invalid-response' : 'dws-failed', detail)
  }

  return { ok: true, value: { group: groupName } }
}

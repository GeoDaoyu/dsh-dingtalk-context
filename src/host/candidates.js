/**
 * Read-only candidate lookup for the DingTalk context picker.
 *
 * The Host runs the dws executable installed by the DingTalk plugin to list
 * recent messages in DSH 任务上下文. It returns only bounded metadata and
 * previews. The conversation's agent still reads the selected messages in
 * full and sends anything back through the installed DingTalk plugin.
 */
import { execFile } from 'node:child_process'
import { constants as fsConstants } from 'node:fs'
import { access, readdir } from 'node:fs/promises'
import { homedir as osHomedir } from 'node:os'
import { basename, join } from 'node:path'
import { CANDIDATE_LIMIT, GROUP_NAME } from '../shared.js'

const DWS_TIMEOUT_MS = 20_000
const AUTH_TIMEOUT_MS = 8_000
const DWS_MAX_BUFFER = 8 * 1024 * 1024
const MAX_PREVIEW = 140
const MAX_SENDER = 80
const MAX_DETAIL = 240
const MAX_ID = 512

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function versionDirectoryPattern(platform, arch) {
  return new RegExp(`^dws-(\\d+)\\.(\\d+)\\.(\\d+)-${escapeRegExp(platform)}-${escapeRegExp(arch)}$`, 'u')
}

function executableName(platform) {
  return platform === 'win32' ? 'dws.exe' : 'dws'
}

function compareVersions(left, right) {
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index]
  }
  return 0
}

async function directoryEntries(path) {
  try {
    return await readdir(path, { withFileTypes: true })
  } catch {
    return []
  }
}

/**
 * Executable candidates installed by DingTalk. The active profile's cache is
 * preferred when the Host can name it; otherwise cached profile directories
 * are searched as well and the newest executable wins. Missing cache
 * directories are normal before the DingTalk plugin has downloaded dws.
 */
export async function findDwsCandidates({
  env = process.env,
  home,
  platform = process.platform,
  arch = process.arch,
} = {}) {
  const dshHome = home ?? (env.DSH_HOME?.trim() || join(osHomedir(), '.dsh'))
  const cache = join(dshHome, 'cache', 'dingtalk')
  const profile = env.DSH_PROFILE?.trim() || (env.DSH_PROFILE_DIR ? basename(env.DSH_PROFILE_DIR) : '')
  const roots = profile !== ''
    ? [join(cache, profile), cache]
    : await cacheRoots(cache)

  const pattern = versionDirectoryPattern(platform, arch)
  const file = executableName(platform)
  const candidates = []
  for (const [rootIndex, root] of roots.entries()) {
    for (const entry of await directoryEntries(root)) {
      if (!entry.isDirectory()) continue
      const match = pattern.exec(entry.name)
      if (match === null) continue
      const executable = join(root, entry.name, file)
      try {
        await access(executable, fsConstants.X_OK)
      } catch {
        continue
      }
      candidates.push({ executable, version: match.slice(1).map(Number), rootIndex })
    }
  }
  candidates.sort((left, right) => {
    if (profile !== '' && left.rootIndex !== right.rootIndex) return left.rootIndex - right.rootIndex
    return compareVersions(right.version, left.version) || left.rootIndex - right.rootIndex
  })
  return candidates
}

/** The shared cache plus each profile subdirectory when no profile is named. */
async function cacheRoots(cache) {
  const roots = [cache]
  for (const entry of await directoryEntries(cache)) {
    if (!entry.isDirectory()) continue
    if (entry.name.startsWith('dws-') || entry.name.startsWith('skill-')) continue
    roots.push(join(cache, entry.name))
  }
  return roots
}

/** The executable the DingTalk plugin currently installed, if any. */
export async function findDws(options) {
  return (await findDwsCandidates(options))[0]?.executable
}

/**
 * Run one dws command without a shell. A timeout or an unlaunchable executable
 * is returned as data so the caller can classify it with its other failures.
 */
export function runDws(executable, args, timeoutMs = DWS_TIMEOUT_MS) {
  return new Promise((resolve) => {
    execFile(executable, args, {
      encoding: 'utf8',
      timeout: timeoutMs,
      maxBuffer: DWS_MAX_BUFFER,
      windowsHide: true,
    }, (error, stdout, stderr) => {
      const out = typeof stdout === 'string' ? stdout : ''
      const err = typeof stderr === 'string' ? stderr : ''
      if (error === null) {
        resolve({ exitCode: 0, stdout: out, stderr: err })
        return
      }
      if (typeof error.code === 'string') {
        resolve({ exitCode: null, stdout: out, stderr: err, failureCode: error.code, message: error.message })
        return
      }
      resolve({
        exitCode: typeof error.code === 'number' ? error.code : null,
        stdout: out,
        stderr: err,
        timedOut: error.killed === true,
        message: error.message,
      })
    })
  })
}

/** First complete JSON object in output that may carry notices around it. */
export function firstJsonValue(text) {
  if (typeof text !== 'string') return undefined
  const start = text.indexOf('{')
  if (start < 0) return undefined
  let depth = 0
  let inString = false
  let escaped = false
  for (let index = start; index < text.length; index += 1) {
    const char = text[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      continue
    }
    if (char === '{') depth += 1
    if (char === '}') {
      depth -= 1
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, index + 1))
        } catch {
          return undefined
        }
      }
    }
  }
  return undefined
}

function errorFromText(...texts) {
  for (const text of texts) {
    const value = firstJsonValue(text)
    if (value === null || typeof value !== 'object') continue
    const error = value.error ?? value
    if (error === null || typeof error !== 'object') continue
    const details = error.details !== null && typeof error.details === 'object' ? error.details : undefined
    return {
      message: typeof error.message === 'string' ? error.message : '',
      details,
      reason: typeof error.reason === 'string' ? error.reason : undefined,
    }
  }
  return {}
}

export function isChatResolutionFailure(error) {
  const details = error?.details
  if (details?.entityType === 'chat' && (details?.type === 'resolution' || error?.reason === 'resolution_not_found')) {
    return true
  }
  return error?.reason === 'resolution_not_found'
}

/** Collapse one value to bounded inline text for a list row and the prompt. */
export function cleanInline(value, maxLength) {
  if (maxLength <= 0) return ''
  const raw = typeof value === 'string'
    ? value
    : value === null || value === undefined
      ? ''
      : String(value)
  const normalized = raw.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/gu, ' ').replace(/\s+/gu, ' ').trim()
  const chars = Array.from(normalized)
  if (chars.length <= maxLength) return normalized
  return `${chars.slice(0, maxLength - 1).join('')}…`
}

function textOf(value) {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.map(textOf).filter(part => part !== '').join(' ')
  if (value !== null && typeof value === 'object') {
    for (const key of ['text', 'content', 'title', 'description', 'summary', 'name']) {
      if (!Object.hasOwn(value, key)) continue
      const text = textOf(value[key])
      if (text.trim() !== '') return text
    }
  }
  return ''
}

function resourcePreview(resourceRefs) {
  if (!Array.isArray(resourceRefs)) return ''
  for (const reference of resourceRefs) {
    if (reference === null || typeof reference !== 'object') continue
    for (const key of ['fileName', 'name', 'title']) {
      if (typeof reference[key] === 'string' && reference[key].trim() !== '') return reference[key]
    }
  }
  return ''
}

function withoutResourcePlaceholders(text) {
  return text
    .replace(/!?\[[^\]]*\]\([^)]*(?:mediaId|fileId|resourceId)=[^)]*\)/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
}

function senderOf(value) {
  if (typeof value === 'string') return value
  if (value !== null && typeof value === 'object') {
    for (const key of ['name', 'sender', 'nickname']) {
      if (typeof value[key] === 'string') return value[key]
    }
  }
  return ''
}

function present(value) {
  if (value === null || value === undefined || value === false || value === 0 || value === '') return false
  return !(typeof value === 'string' && value.trim().toLowerCase() === 'false')
}

export function classifyMessage(message) {
  const type = typeof message?.messageType === 'string' ? message.messageType.toLowerCase() : ''
  if (type.includes('merge') || type.includes('combine') || type.includes('chatrecord')) return 'merge'
  if (type.includes('forward') || present(message?.forwarded)) return 'forward'
  if (type.includes('markdown')) return 'markdown'
  if (type.includes('link')) return 'link'
  if (type.includes('file')) return 'file'
  if (type.includes('image') || type.includes('picture') || type.includes('photo')) return 'image'
  if (type.includes('audio') || type.includes('voice')) return 'audio'
  if (type.includes('video')) return 'video'
  if (type.includes('card')) return 'card'
  if (type.includes('text')) return 'text'
  return 'other'
}

function previewOf(message, kind) {
  const text = withoutResourcePlaceholders(textOf(message.text))
  const fileName = resourcePreview(message.resourceRefs)
  if (kind === 'file') return cleanInline(fileName || text, MAX_PREVIEW)
  return cleanInline(text || fileName, MAX_PREVIEW)
}

function messageIdOf(value) {
  if (typeof value === 'string') return value.trim().slice(0, MAX_ID)
  if (typeof value === 'number') return String(value).slice(0, MAX_ID)
  return ''
}

export function normalizeTime(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(value < 1e12 ? value * 1000 : value)
    return Number.isNaN(date.getTime()) ? '' : date.toISOString()
  }
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (/^\d{10,13}$/u.test(trimmed)) {
    const date = new Date(trimmed.length === 10 ? Number(trimmed) * 1000 : Number(trimmed))
    return Number.isNaN(date.getTime()) ? '' : date.toISOString()
  }
  return cleanInline(trimmed, 64)
}

/**
 * Convert raw dws messages into picker candidates. Candidates need an ID the
 * agent can later read, are de-duplicated by it, and are ordered newest first
 * only when every candidate has a parseable time.
 */
export function normalizeMessages(messages, limit = CANDIDATE_LIMIT) {
  if (!Array.isArray(messages)) return []
  const seen = new Set()
  const entries = []
  for (const [order, message] of messages.entries()) {
    if (message === null || typeof message !== 'object') continue
    const id = messageIdOf(message.messageId ?? message.openMessageId)
    if (id === '' || seen.has(id)) continue
    seen.add(id)
    const time = normalizeTime(message.createTime)
    const kind = classifyMessage(message)
    entries.push({
      id,
      time,
      timestamp: Date.parse(time),
      order,
      item: {
        id,
        time,
        sender: cleanInline(senderOf(message.sender), MAX_SENDER),
        kind,
        preview: previewOf(message, kind),
      },
    })
  }
  if (entries.every(entry => Number.isFinite(entry.timestamp))) {
    entries.sort((left, right) => right.timestamp - left.timestamp || left.order - right.order)
  }
  return entries.slice(0, Math.max(0, limit)).map(entry => entry.item)
}

function listPayload(value) {
  if (value === null || typeof value !== 'object') return undefined
  if (Array.isArray(value.messages)) return value
  const data = value.data
  if (data !== null && typeof data === 'object' && Array.isArray(data.messages)) return data
  return undefined
}

function isPartial(payload) {
  const failures = Array.isArray(payload.failures) ? payload.failures.length : 0
  const failedCount = typeof payload.failedCount === 'number' ? payload.failedCount : 0
  const incomplete = payload.complete === false && payload.hasMore !== true
  return payload.partial === true || failures > 0 || failedCount > 0 || incomplete
}

function failure(code, detail) {
  const clean = cleanInline(detail, MAX_DETAIL)
  return clean === '' ? { ok: false, code } : { ok: false, code, detail: clean }
}

export async function classifyCommandFailure(executable, result, runner) {
  const error = errorFromText(result.stderr, result.stdout)
  if (isChatResolutionFailure(error)) return failure('group-missing', error.message)
  if (result.exitCode === null) return failure('dws-failed', error.message || result.message)

  const auth = await runner(executable, ['auth', 'status', '--readonly', '--format', 'json'], AUTH_TIMEOUT_MS)
  if (auth.timedOut === true) return failure('dws-failed', error.message)
  if (auth.failureCode !== undefined) {
    if (auth.failureCode === 'ENOENT' || auth.failureCode === 'EACCES') return failure('dws-missing')
    return failure('dws-failed', error.message || auth.message)
  }
  const value = firstJsonValue(auth.stdout) ?? firstJsonValue(auth.stderr)
  const authenticated = value?.authenticated ?? value?.data?.authenticated
  if (authenticated === false) return failure('auth-required')
  return failure('dws-failed', error.message || cleanInline(result.stderr || result.message, MAX_DETAIL))
}

/**
 * Read recent candidates from the fixed group using the installed DingTalk
 * CLI. Every expected setup or transport problem is returned as an explicit
 * code; the browser maps those codes to localized copy.
 */
export async function readCandidates({
  groupName = GROUP_NAME,
  limit = CANDIDATE_LIMIT,
  executable,
  env = process.env,
  home,
  platform = process.platform,
  arch = process.arch,
  runner = runDws,
} = {}) {
  const dws = executable ?? await findDws({ env, home, platform, arch })
  if (dws === undefined) return failure('dws-missing')

  const list = await runner(dws, [
    'chat', '+chat-messages',
    '--group', groupName,
    '--limit', String(limit),
    '--no-reactions',
    '--format', 'json',
  ], DWS_TIMEOUT_MS)
  if (list.timedOut === true) return failure('timeout')
  if (list.failureCode !== undefined) {
    if (list.failureCode === 'ENOENT' || list.failureCode === 'EACCES') return failure('dws-missing')
    return failure('dws-failed', list.message)
  }
  if (list.exitCode !== 0) return classifyCommandFailure(dws, list, runner)

  const payload = listPayload(firstJsonValue(list.stdout))
  if (payload === undefined) return failure('invalid-response')
  return {
    ok: true,
    value: {
      group: groupName,
      items: normalizeMessages(payload.messages, limit),
      partial: isPartial(payload),
    },
  }
}

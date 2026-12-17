import { randomUUID } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { bundledEvidence, sampleText } from './data.js'
import { compileStructuredClaims, compileText, extractClaims } from './compiler.js'
import { candidatesFromClaims, extractEvidenceCandidates } from './candidates.js'
import type { EvidenceCandidates } from './candidates.js'
import { loadLiveEvidence } from './evidence.js'
import type { EvidenceProgress } from './evidence.js'
import { renderSvgReport, renderTextReport } from './report.js'
import {
  OfficialDataError,
  officialSparqlEndpoint,
} from './shl.js'
import { wikidataApiEndpoint } from './wikidata.js'
import {
  ApiError,
  MAX_BODY_BYTES,
  MAX_CLAIMS,
  MAX_EVIDENCE_RECORDS,
  MAX_TEXT_CHARACTERS,
  parseCompileRequest,
} from './validation.js'
import type { CompilationResult, CompileRequest, EvidenceBundle } from './types.js'

const host = process.env.CHRONOLINT_HOST ?? '127.0.0.1'
const port = Number.parseInt(process.env.CHRONOLINT_PORT ?? '4177', 10)
const corsOrigin = process.env.CHRONOLINT_CORS_ORIGIN

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('CHRONOLINT_PORT 必须是 1 到 65535 之间的整数。')
}

const setCommonHeaders = (response: ServerResponse, requestId: string): void => {
  response.setHeader('X-Request-Id', requestId)
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('Cache-Control', 'no-store')
  if (corsOrigin) response.setHeader('Access-Control-Allow-Origin', corsOrigin)
}

const send = (
  response: ServerResponse,
  status: number,
  contentType: string,
  body: string,
  requestId: string,
): void => {
  setCommonHeaders(response, requestId)
  response.statusCode = status
  response.setHeader('Content-Type', contentType)
  response.setHeader('Content-Length', Buffer.byteLength(body))
  response.end(body)
}

const sendJson = (
  response: ServerResponse,
  status: number,
  body: unknown,
  requestId: string,
): void => send(response, status, 'application/json; charset=utf-8', `${JSON.stringify(body, null, 2)}\n`, requestId)

const readJson = async (request: IncomingMessage): Promise<unknown> => {
  const contentType = request.headers['content-type'] ?? ''
  if (!contentType.toLowerCase().startsWith('application/json')) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', '请求必须使用 application/json。')
  }

  const chunks: Buffer[] = []
  let totalBytes = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    totalBytes += buffer.length
    if (totalBytes > MAX_BODY_BYTES) {
      throw new ApiError(
        413,
        'BODY_TOO_LARGE',
        `请求体不能超过 ${MAX_BODY_BYTES} 字节。`,
      )
    }
    chunks.push(buffer)
  }

  const raw = Buffer.concat(chunks).toString('utf8')
  if (raw.trim().length === 0) {
    throw new ApiError(400, 'EMPTY_BODY', '请求体不能为空。')
  }
  try {
    return JSON.parse(raw) as unknown
  } catch {
    throw new ApiError(400, 'INVALID_JSON', '请求体不是有效 JSON。')
  }
}

const evidenceCandidatesFor = (request: CompileRequest): EvidenceCandidates => {
  if (request.evidence || request.evidenceMode === 'fixture') {
    return { people: [], organizations: [], events: [], places: [] }
  }
  return request.text !== undefined
    ? extractEvidenceCandidates(request.text)
    : candidatesFromClaims(request.claims ?? [])
}

const resolveEvidence = async (
  request: CompileRequest,
  candidates = evidenceCandidatesFor(request),
  onProgress?: (progress: EvidenceProgress) => void,
): Promise<EvidenceBundle> => {
  if (request.evidence) return request.evidence
  if (request.evidenceMode === 'fixture') return bundledEvidence
  return loadLiveEvidence(candidates, onProgress)
}

const compile = (request: CompileRequest, evidence: EvidenceBundle): CompilationResult => {
  if (request.text !== undefined) return compileText(request.text, evidence)
  if (request.claims !== undefined) return compileStructuredClaims(request.claims, evidence)
  throw new ApiError(422, 'INVALID_REQUEST', '缺少 text 或 claims。')
}

const apiDescription = `ChronoLint API-only service

POST /v1/compile       -> application/json
POST /v1/compile.ndjson -> application/x-ndjson (progress + result)
POST /v1/compile.txt   -> text/plain
POST /v1/compile.svg   -> image/svg+xml
POST /v1/extract       -> application/json
GET  /v1/capabilities  -> application/json
GET  /v1/rules         -> application/json
GET  /v1/example       -> application/json
GET  /health           -> text/plain

请求必须使用 JSON，并且只能提供 text 或 claims 其中之一。
不提供 evidence 时，默认实时查询上海图书馆规范数据与 Wikidata 可追溯声明；开发夹具必须显式指定 evidenceMode=fixture。
本服务不提供 HTML、UI 或静态页面。
`

const rules = [
  { code: 'E101', rule: 'POST_MORTEM', severity: 'error', description: '人物在去世后出现' },
  { code: 'E102', rule: 'PRE_BIRTH', severity: 'error', description: '人物在出生前出现' },
  { code: 'W201', rule: 'ROLE_CONFLICT', severity: 'warning', description: '任职年代或地点冲突' },
  { code: 'E301', rule: 'EVENT_TIME', severity: 'error', description: '事件日期冲突' },
  { code: 'E401', rule: 'PRE_FOUNDATION', severity: 'error', description: '机构在成立前出现' },
  { code: 'W501', rule: 'SPACE_TIME', severity: 'warning', description: '人物出现明显时空冲突' },
]

const server = createServer(async (request, response) => {
  const requestId = randomUUID()
  const startedAt = Date.now()
  const method = request.method ?? 'GET'
  const path = new URL(request.url ?? '/', `http://${host}:${port}`).pathname

  try {
    if (method === 'OPTIONS') {
      setCommonHeaders(response, requestId)
      response.statusCode = 204
      response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
      response.end()
      return
    }

    if (method === 'GET' && path === '/') {
      send(response, 200, 'text/plain; charset=utf-8', apiDescription, requestId)
      return
    }
    if (method === 'GET' && path === '/health') {
      send(response, 200, 'text/plain; charset=utf-8', 'ok\n', requestId)
      return
    }
    if (method === 'GET' && path === '/v1/capabilities') {
      sendJson(
        response,
        200,
        {
          apiVersion: 'v1',
          backend: true,
          htmlOrUi: false,
          accepts: ['raw_text', 'structured_claims', 'client_supplied_evidence'],
          returns: ['application/json', 'application/x-ndjson', 'text/plain', 'image/svg+xml'],
          claimExtraction: 'deterministic_grammar_v2',
          llmExtractionConnected: false,
          officialLibraryDataConnected: true,
          officialLibraryMode: 'live_sparql_on_demand_with_traceable_fallback',
          officialLibraryScope: [
            'person_identity',
            'person_birth_year',
            'person_death_year',
            'organization_identity',
            'organization_founded_year',
          ],
          officialLibraryEndpoint: officialSparqlEndpoint,
          supplementalEvidence: {
            provider: 'Wikidata',
            endpoint: wikidataApiEndpoint,
            scope: ['person_roles_with_start_end_qualifiers', 'event_dates', 'place_coordinates'],
          },
          defaultEvidenceMode: 'official_live',
          bundledEvidence: 'explicit_development_fixture_only',
          limits: {
            bodyBytes: MAX_BODY_BYTES,
            textCharacters: MAX_TEXT_CHARACTERS,
            claims: MAX_CLAIMS,
            evidenceRecords: MAX_EVIDENCE_RECORDS,
          },
        },
        requestId,
      )
      return
    }
    if (method === 'GET' && path === '/v1/rules') {
      sendJson(response, 200, { apiVersion: 'v1', rules }, requestId)
      return
    }
    if (method === 'GET' && path === '/v1/example') {
      sendJson(
        response,
        200,
        {
          liveRequest: { text: '1920年，盛宣怀在上海主持会议。' },
          fixtureRequest: { text: sampleText, evidenceMode: 'fixture' },
          note: '默认请求实时查询上海图书馆规范数据与 Wikidata 可追溯声明；fixture 只用于离线开发回归且必须显式选择。',
        },
        requestId,
      )
      return
    }

    const compileRoutes = new Set([
      '/v1/compile',
      '/v1/compile.ndjson',
      '/v1/compile.txt',
      '/v1/compile.svg',
      '/v1/extract',
    ])
    if (compileRoutes.has(path) && method !== 'POST') {
      response.setHeader('Allow', 'POST')
      throw new ApiError(405, 'METHOD_NOT_ALLOWED', `${path} 只接受 POST。`)
    }
    if (method === 'POST' && compileRoutes.has(path)) {
      const body = parseCompileRequest(await readJson(request))
      if (path === '/v1/compile.ndjson') {
        setCommonHeaders(response, requestId)
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
        response.setHeader('X-Accel-Buffering', 'no')
        response.flushHeaders()

        const candidates = evidenceCandidatesFor(body)
        const candidateCounts = {
          people: candidates.people.length,
          organizations: candidates.organizations.length,
          events: candidates.events.length,
          places: candidates.places.length,
        }
        const candidateTotal = Object.values(candidateCounts).reduce((sum, count) => sum + count, 0)
        const providerLookupTotal =
          candidateCounts.people * 2 +
          candidateCounts.organizations * 2 +
          candidateCounts.events +
          candidateCounts.places
        let completedStages = 1
        let providerLookupsCompleted = 0
        let current = '请求已解析，准备查询证据'
        const failedItems: Array<{ institution: string; dataset: string; error: string }> = []
        const writeEvent = (event: Record<string, unknown>): void => {
          if (response.writableEnded || response.destroyed) return
          response.write(`${JSON.stringify({ requestId, elapsedMs: Date.now() - startedAt, ...event })}\n`)
        }
        const progress = (type: 'progress' | 'heartbeat', stage: string): void => {
          const elapsedSeconds = Math.max((Date.now() - startedAt) / 1_000, 0.001)
          writeEvent({
            type,
            stage,
            completedStages,
            totalStages: 4,
            current,
            candidateEntities: {
              processed: completedStages >= 2 ? candidateTotal : 0,
              total: candidateTotal,
              byType: candidateCounts,
            },
            providerLookups: {
              processed: providerLookupsCompleted,
              total: providerLookupTotal,
              perSecond: Number((providerLookupsCompleted / elapsedSeconds).toFixed(2)),
            },
            failedItems,
          })
        }

        progress('progress', 'input_parsed')
        current = candidateTotal > 0
          ? `正在查证据：${[...candidates.people, ...candidates.organizations, ...candidates.events, ...candidates.places].join('、')}`
          : '正在读取请求指定的证据包'
        progress('heartbeat', 'evidence_resolution')
        const heartbeat = setInterval(() => progress('heartbeat', 'evidence_resolution'), 2_000)
        heartbeat.unref()
        try {
          const evidence = await resolveEvidence(body, candidates, (item) => {
            providerLookupsCompleted = item.candidateLookupsCompleted
            current = `${item.institution} / ${item.dataset}`
            if (item.error) {
              failedItems.push({
                institution: item.institution,
                dataset: item.dataset,
                error: item.error,
              })
            }
            progress('progress', 'evidence_resolution')
          })
          completedStages = 2
          providerLookupsCompleted = providerLookupTotal
          current = `证据已解析：匹配 ${evidence.lookup?.matched.length ?? 0}，歧义 ${evidence.lookup?.ambiguous.length ?? 0}，未找到 ${evidence.lookup?.notFound.length ?? 0}`
          progress('progress', 'evidence_resolved')

          const result = compile(body, evidence)
          completedStages = 3
          current = `六类规则执行完成：${result.diagnostics.length} 条诊断`
          progress('progress', 'rules_compiled')

          completedStages = 4
          current = '结果已返回'
          writeEvent({
            type: 'result',
            stage: 'completed',
            completedStages,
            totalStages: 4,
            current,
            candidateEntities: { processed: candidateTotal, total: candidateTotal, byType: candidateCounts },
            providerLookups: {
              processed: providerLookupsCompleted,
              total: providerLookupTotal,
              perSecond: Number((providerLookupsCompleted / Math.max((Date.now() - startedAt) / 1_000, 0.001)).toFixed(2)),
            },
            failedItems,
            result,
          })
        } catch (error) {
          const apiError = error instanceof ApiError
            ? error
            : error instanceof OfficialDataError
              ? new ApiError(503, 'OFFICIAL_DATA_UNAVAILABLE', error.message)
              : new ApiError(500, 'INTERNAL_ERROR', '服务器内部错误。')
          current = `失败：${apiError.message}`
          writeEvent({
            type: 'error',
            stage: 'failed',
            completedStages,
            totalStages: 4,
            current,
            failedItems,
            error: { status: apiError.status, code: apiError.code, message: apiError.message },
          })
        } finally {
          clearInterval(heartbeat)
          response.end()
        }
        return
      }

      const evidence = await resolveEvidence(body)

      if (path === '/v1/extract') {
        if (body.text === undefined) {
          throw new ApiError(422, 'INVALID_REQUEST', '/v1/extract 只接受 text 输入。')
        }
        sendJson(
          response,
          200,
          {
            requestId,
            extractor: 'deterministic_grammar_v2',
            evidence: {
              bundleId: evidence.id,
              version: evidence.version,
              mode: evidence.mode,
              ...(evidence.lookup === undefined ? {} : { lookup: evidence.lookup }),
            },
            claims: extractClaims(body.text, evidence),
            elapsedMs: Date.now() - startedAt,
          },
          requestId,
        )
        return
      }

      const result = compile(body, evidence)
      if (path === '/v1/compile.txt') {
        send(response, 200, 'text/plain; charset=utf-8', renderTextReport(result), requestId)
        return
      }
      if (path === '/v1/compile.svg') {
        send(response, 200, 'image/svg+xml; charset=utf-8', renderSvgReport(result), requestId)
        return
      }
      sendJson(
        response,
        200,
        { requestId, elapsedMs: Date.now() - startedAt, result },
        requestId,
      )
      return
    }

    throw new ApiError(404, 'NOT_FOUND', `没有该 API：${method} ${path}`)
  } catch (error) {
    const apiError = error instanceof ApiError
      ? error
      : error instanceof OfficialDataError
        ? new ApiError(503, 'OFFICIAL_DATA_UNAVAILABLE', error.message)
        : new ApiError(500, 'INTERNAL_ERROR', '服务器内部错误。')
    sendJson(
      response,
      apiError.status,
      {
        requestId,
        error: {
          code: apiError.code,
          message: apiError.message,
          ...(apiError.details === undefined ? {} : { details: apiError.details }),
        },
      },
      requestId,
    )
  } finally {
    const log = {
      time: new Date().toISOString(),
      requestId,
      method,
      path,
      status: response.statusCode,
      elapsedMs: Date.now() - startedAt,
    }
    process.stdout.write(`${JSON.stringify(log)}\n`)
  }
})

server.listen(port, host, () => {
  process.stdout.write(
    `${JSON.stringify({ event: 'chronolint.started', host, port, htmlOrUi: false })}\n`,
  )
})

const shutdown = (signal: string): void => {
  process.stdout.write(`${JSON.stringify({ event: 'chronolint.stopping', signal })}\n`)
  server.close(() => process.exit(0))
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

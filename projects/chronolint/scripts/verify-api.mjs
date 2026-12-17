import assert from 'node:assert/strict'

const baseUrl = (process.env.CHRONOLINT_VERIFY_URL ?? 'http://127.0.0.1:4177').replace(/\/$/, '')

const post = async (path, body) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { response, text: await response.text() }
}

const root = await fetch(`${baseUrl}/`)
assert.equal(root.status, 200)
assert.match(root.headers.get('content-type') ?? '', /^text\/plain/)
assert.doesNotMatch(await root.text(), /<html/i)

const capabilitiesResponse = await fetch(`${baseUrl}/v1/capabilities`)
const capabilities = await capabilitiesResponse.json()
assert.equal(capabilities.htmlOrUi, false)
assert.equal(capabilities.officialLibraryDataConnected, true)
assert.equal(capabilities.defaultEvidenceMode, 'official_live')
assert.equal(capabilities.claimExtraction, 'deterministic_grammar_v2')
assert.deepEqual(capabilities.supplementalEvidence.scope, [
  'person_roles_with_start_end_qualifiers',
  'event_dates',
  'place_coordinates',
])

const live = await post('/v1/compile', {
  text: '1920年，盛宣怀在上海主持会议。1800年，盛宣怀在上海参加活动。1910年，袁世凯担任中华民国大总统。1888年，商务印书馆在上海出版教科书。1919年5月2日，五四运动在北京爆发。1912年5月4日，盛宣怀在上海活动；1912年5月4日，盛宣怀也在北京授课。',
})
assert.equal(live.response.status, 200)
const livePayload = JSON.parse(live.text)
assert.equal(livePayload.result.evidence.mode, 'official_live')
assert.deepEqual(livePayload.result.evidence.lookup.byType.people.matched, ['盛宣怀', '袁世凯'])
assert.deepEqual(livePayload.result.evidence.lookup.byType.organizations.matched, ['商务印书馆'])
assert.deepEqual(livePayload.result.evidence.lookup.byType.events.matched, ['五四运动'])
assert.deepEqual(livePayload.result.evidence.lookup.byType.places.matched, ['上海', '北京'])
const liveCodes = new Set(livePayload.result.diagnostics.map((item) => item.code))
for (const code of ['E101', 'E102', 'W201', 'E301', 'E401', 'W501']) assert.ok(liveCodes.has(code), code)
const diagnosticFor = (code) => livePayload.result.diagnostics.find((item) => item.code === code)
assert.match(
  diagnosticFor('E101').evidence[0].url,
  /^http:\/\/data\.library\.sh\.cn\/entity\/person\//,
)
assert.match(
  diagnosticFor('E401').evidence[0].url,
  /^http:\/\/data\.library\.sh\.cn\/entity\/organization\//,
)
assert.equal(diagnosticFor('E301').evidence[0].recordId, 'Q279790')
assert.match(diagnosticFor('W201').evidence[0].dataset, /P39/)
assert.deepEqual(
  diagnosticFor('W501').evidence.filter((source) => /P625/.test(source.dataset)).map((source) => source.recordId),
  ['Q8686', 'Q956'],
)

const validRole = await post('/v1/compile', { text: '1916年，袁世凯担任中华民国大总统。' })
assert.equal(validRole.response.status, 200)
assert.ok(!JSON.parse(validRole.text).result.diagnostics.some((item) => item.code === 'W201'))

const stableUri = await post('/v1/compile', {
  claims: [{
    sentence: '1920年盛宣怀主持会议。',
    year: 1920,
    people: ['http://data.library.sh.cn/entity/person/4lnpsgh342b2n1ru'],
  }],
})
assert.equal(stableUri.response.status, 200)
const stableUriPayload = JSON.parse(stableUri.text)
assert.equal(stableUriPayload.result.claims[0].people[0].name, '盛宣怀')
assert.equal(stableUriPayload.result.claims[0].people[0].source.entityLinkMethod, 'stable_uri')
assert.ok(stableUriPayload.result.diagnostics.some((item) => item.code === 'E101'))

const unknown = await post('/v1/compile', { text: '1901年，麒麟魑魅参加会议。' })
assert.equal(unknown.response.status, 200)
const unknownPayload = JSON.parse(unknown.text)
assert.ok(unknownPayload.result.diagnostics.some((item) => item.code === 'U001'))
assert.deepEqual(unknownPayload.result.evidence.lookup.byType.people.notFound, ['麒麟魑魅'])

const fixture = await post('/v1/compile', {
  evidenceMode: 'fixture',
  text: '1920年，盛宣怀在上海主持会议。1800年，鲁迅在上海参加活动。1888年，商务印书馆在上海出版教科书。1902年，蔡元培以北京大学校长身份在北京主持校务。1919年5月2日，五四运动在北京爆发。1919年5月4日，鲁迅在广州活动；1919年5月4日，鲁迅也在北京活动。',
})
assert.equal(fixture.response.status, 200)
const fixturePayload = JSON.parse(fixture.text)
const codes = new Set(fixturePayload.result.diagnostics.map((item) => item.code))
for (const code of ['E101', 'E102', 'W201', 'E301', 'E401', 'W501']) assert.ok(codes.has(code), code)

const svg = await post('/v1/compile.svg', { text: '1920年，盛宣怀在上海主持会议。' })
assert.equal(svg.response.status, 200)
assert.match(svg.response.headers.get('content-type') ?? '', /^image\/svg\+xml/)
assert.match(svg.text, /^<\?xml/)

const textReport = await post('/v1/compile.txt', { text: '1919年5月2日，五四运动在北京爆发。' })
assert.equal(textReport.response.status, 200)
assert.match(textReport.response.headers.get('content-type') ?? '', /^text\/plain/)
assert.match(textReport.text, /E301/)
assert.match(textReport.text, /https:\/\/www\.wikidata\.org\/wiki\/Q279790/)

const stream = await post('/v1/compile.ndjson', { text: '1920年，盛宣怀在上海主持会议。' })
assert.equal(stream.response.status, 200)
assert.match(stream.response.headers.get('content-type') ?? '', /^application\/x-ndjson/)
const streamEvents = stream.text.trim().split('\n').map((line) => JSON.parse(line))
assert.ok(streamEvents.some((event) => event.type === 'heartbeat'))
for (const stage of ['input_parsed', 'evidence_resolved', 'rules_compiled', 'completed']) {
  assert.ok(streamEvents.some((event) => event.stage === stage), stage)
}
const streamProgress = streamEvents.filter((event) => event.type === 'progress')
for (let index = 1; index < streamProgress.length; index += 1) {
  assert.ok(streamProgress[index].completedStages >= streamProgress[index - 1].completedStages)
  assert.ok(streamProgress[index].providerLookups.processed >= streamProgress[index - 1].providerLookups.processed)
}
const streamResult = streamEvents.find((event) => event.type === 'result')
assert.equal(streamResult.completedStages, streamResult.totalStages)
assert.equal(streamResult.candidateEntities.processed, streamResult.candidateEntities.total)
assert.ok(streamResult.result.diagnostics.some((item) => item.code === 'E101'))

const page = await fetch(`${baseUrl}/index.html`)
assert.equal(page.status, 404)
assert.match(page.headers.get('content-type') ?? '', /^application\/json/)

const mixedMode = await post('/v1/compile', {
  text: '1901年，张某参加会议。',
  evidenceMode: 'fixture',
  evidence: {},
})
assert.equal(mixedMode.response.status, 422)

process.stdout.write('ChronoLint API acceptance: PASS\n')

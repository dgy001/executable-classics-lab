import type { CompilationResult, Diagnostic, Severity } from './types.js'

const severityLabel: Record<Severity, string> = {
  error: 'ERROR',
  warning: 'WARNING',
  verified: 'VERIFIED',
  unknown: 'UNKNOWN',
}

export const renderTextReport = (result: CompilationResult): string => {
  const lines = [
    'ChronoLint 史实编译报告',
    `完整度指数：${result.integrityScore}/100（只基于当前证据和六类硬约束）`,
    `错误：${result.counts.error}；风险：${result.counts.warning}；通过：${result.counts.verified}；未知：${result.counts.unknown}`,
    `输入：${result.inputMode}；抽取器：${result.extractor}`,
    `证据：${result.evidence.label} / ${result.evidence.version} / ${result.evidence.mode}`,
    `覆盖：${result.coverage.linkedClaimCount}/${result.coverage.claimCount} 条 claim 已链接；${result.coverage.linkedEntityCount} 个实体`,
    '',
  ]

  for (const diagnostic of result.diagnostics) {
    const claim = result.claims.find((candidate) => candidate.id === diagnostic.claimId)
    lines.push(
      `[${severityLabel[diagnostic.severity]} ${diagnostic.code}] ${diagnostic.title}`,
      `Claim: ${claim?.sentence ?? diagnostic.claimId}`,
      `判断: ${diagnostic.summary}`,
      diagnostic.formula ? `规则: ${diagnostic.formula}` : '',
      diagnostic.evidence.length > 0
        ? `证据: ${diagnostic.evidence.map((item) => [
            `${item.institution}/${item.dataset}/${item.recordId}`,
            item.fact,
            item.url,
          ].filter(Boolean).join(' | ')).join('；')}`
        : '证据: 无可链接记录',
      `下一步: ${diagnostic.nextStep}`,
      '',
    )
  }

  lines.push('限制：', ...result.limitations.map((limitation) => `- ${limitation}`))
  return `${lines.filter((line, index) => line !== '' || lines[index - 1] !== '').join('\n')}\n`
}

const escapeXml = (value: string): string =>
  value.replace(/[&<>"']/g, (character) => {
    const replacements: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&apos;',
    }
    return replacements[character] ?? character
  })

const wrap = (value: string, width: number): string[] => {
  const characters = Array.from(value)
  const lines: string[] = []
  for (let index = 0; index < characters.length; index += width) {
    lines.push(characters.slice(index, index + width).join(''))
  }
  return lines.length > 0 ? lines : ['']
}

const colorFor = (diagnostic: Diagnostic): string => {
  const colors: Record<Severity, string> = {
    error: '#d94635',
    warning: '#b7791f',
    verified: '#3f7a4d',
    unknown: '#39788b',
  }
  return colors[diagnostic.severity]
}

export const renderSvgReport = (result: CompilationResult): string => {
  const diagnostics = result.diagnostics.slice(0, 12)
  const diagnosticRows = diagnostics.flatMap((diagnostic) => {
    const claim = result.claims.find((candidate) => candidate.id === diagnostic.claimId)
    return [
      {
        type: 'title',
        color: colorFor(diagnostic),
        text: `${severityLabel[diagnostic.severity]} ${diagnostic.code} · ${diagnostic.title}`,
      },
      ...wrap(claim?.sentence ?? diagnostic.claimId, 46).map((text) => ({
        type: 'claim',
        color: '#34362f',
        text,
      })),
      ...wrap(diagnostic.summary, 46).map((text) => ({
        type: 'summary',
        color: '#62665b',
        text,
      })),
      ...diagnostic.evidence.slice(0, 3).flatMap((source) =>
        wrap(
          `来源 ${source.institution}/${source.dataset}/${source.recordId} · ${source.fact}${source.url ? ` · ${source.url}` : ''}`,
          66,
        ).map((text) => ({
          type: 'source',
          color: '#74786e',
          text,
        })),
      ),
      { type: 'space', color: 'transparent', text: '' },
    ]
  })
  const height = Math.max(420, 250 + diagnosticRows.length * 25)
  let y = 228
  const rowSvg = diagnosticRows
    .map((row) => {
      if (row.type === 'space') {
        y += 9
        return ''
      }
      const fontSize = row.type === 'title' ? 17 : row.type === 'source' ? 12 : 15
      const fontWeight = row.type === 'title' ? 700 : 400
      const rendered = `<text x="76" y="${y}" fill="${row.color}" font-size="${fontSize}" font-weight="${fontWeight}">${escapeXml(row.text)}</text>`
      y += row.type === 'source' ? 20 : 25
      return rendered
    })
    .join('')

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${height}" viewBox="0 0 1200 ${height}" role="img" aria-label="ChronoLint 史实编译报告">
  <rect width="1200" height="${height}" fill="#f1eee5"/>
  <rect x="36" y="36" width="1128" height="${height - 72}" fill="#fbfaf5" stroke="#c8c3b5"/>
  <text x="76" y="86" fill="#20221d" font-family="sans-serif" font-size="30" font-weight="700">ChronoLint 史实编译报告</text>
  <text x="76" y="122" fill="#6b6f63" font-family="sans-serif" font-size="15">只基于当前证据和六类确定性硬约束；不是完整历史真实性证明</text>
  <text x="76" y="177" fill="#20221d" font-family="sans-serif" font-size="44" font-weight="700">${result.integrityScore}</text>
  <text x="150" y="176" fill="#6b6f63" font-family="sans-serif" font-size="16">/ 100</text>
  <text x="260" y="160" fill="#d94635" font-family="sans-serif" font-size="18" font-weight="700">${result.counts.error} ERRORS</text>
  <text x="420" y="160" fill="#b7791f" font-family="sans-serif" font-size="18" font-weight="700">${result.counts.warning} WARNINGS</text>
  <text x="610" y="160" fill="#3f7a4d" font-family="sans-serif" font-size="18" font-weight="700">${result.counts.verified} VERIFIED</text>
  <text x="800" y="160" fill="#39788b" font-family="sans-serif" font-size="18" font-weight="700">${result.counts.unknown} UNKNOWN</text>
  <line x1="76" y1="198" x2="1124" y2="198" stroke="#d8d3c7"/>
  <g font-family="sans-serif">${rowSvg}</g>
  <text x="76" y="${height - 62}" fill="#8b8d84" font-family="monospace" font-size="12">evidence=${escapeXml(result.evidence.bundleId)} · version=${escapeXml(result.evidence.version)} · mode=${result.evidence.mode}</text>
</svg>`
}

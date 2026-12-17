import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { ExecutableUnit, SourceManifest } from '../src/types'

const projectRoot = fileURLToPath(new URL('..', import.meta.url))
const units = JSON.parse(
  readFileSync(`${projectRoot}/public/data/executable-units.json`, 'utf8'),
) as ExecutableUnit[]
const manifest = JSON.parse(
  readFileSync(`${projectRoot}/public/data/source-manifest.json`, 'utf8'),
) as SourceManifest

describe('可执行古籍数据完整性', () => {
  it('每个执行步骤都存在 sourceMapping，且映射到真实片段', () => {
    for (const unit of units) {
      const mappings = new Map(
        unit.executableUnit.sourceMappings.map((mapping) => [mapping.id, mapping]),
      )
      const segmentIds = new Set([
        ...unit.transcription.problemSegments,
        ...unit.transcription.methodSegments,
      ].map((segment) => segment.id))

      for (const step of unit.executableUnit.steps) {
        expect(step.sourceMappingIds.length).toBeGreaterThan(0)
        for (const mappingId of step.sourceMappingIds) {
          const mapping = mappings.get(mappingId)
          expect(mapping, `${step.id} 缺少 ${mappingId}`).toBeDefined()
          expect(mapping?.segmentIds.length).toBeGreaterThan(0)
          for (const segmentId of mapping?.segmentIds ?? []) {
            expect(segmentIds.has(segmentId), `${mappingId} 引用了不存在的 ${segmentId}`).toBe(true)
          }
        }
      }
    }
  })

  it('核心来源记录包含机构、稳定 URI 和访问日期', () => {
    const core = manifest.records.find((record) => record.id === 'shl-catalog-jiuzhang-qianlong-42')
    expect(core).toBeDefined()
    expect(core?.institution).toBe('上海图书馆')
    expect(core?.uri).toMatch(/^http:\/\/data\.library\.sh\.cn\/gj\/resource\/instance\//)
    expect(core?.accessedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(core?.doi).toBe('STGJ147344')
  })

  it('官方资源规模与项目完成数不会在数据层混淆', () => {
    expect(manifest.officialResourceScale.count).toBe(10802)
    expect(units).toHaveLength(1)
  })

  it('界面执行的简法逐句对应本题后的“其一术”', () => {
    const unit = units[0]
    expect(unit).toBeDefined()
    const method = unit.transcription.methodSegments.map((segment) => segment.text).join('')
    expect(method).toContain('其一術曰')
    expect(method).toContain('置所出率，以少減多，餘為法')
    expect(method).toContain('兩盈、兩不足，以少減多，餘為實')
    expect(method).toContain('實如法而一得人數')
    expect(method).toContain('增不足，即物價')
    expect(method).not.toContain('令維乘所出率')
  })

  it('每个参数也能回指题面片段', () => {
    for (const unit of units) {
      const segmentIds = new Set(unit.transcription.problemSegments.map((segment) => segment.id))
      for (const parameter of unit.executableUnit.parameters) {
        expect(parameter.sourceSegmentIds.length).toBeGreaterThan(0)
        for (const segmentId of parameter.sourceSegmentIds) {
          expect(segmentIds.has(segmentId), `${parameter.id} 引用了不存在的 ${segmentId}`).toBe(true)
        }
      }
    }
  })

  it('来源清单明确记录保守的许可与图片再发布状态', () => {
    const core = manifest.records.find((record) => record.id === 'shl-catalog-jiuzhang-qianlong-42')
    expect(core?.license).toContain('All rights reserved')
    expect(core?.redistributionStatus).toContain('扫描图像未纳入本项目')
    expect(manifest.records.some((record) => record.id === 'wikisource-yingbuzu-transcription')).toBe(true)
  })
})

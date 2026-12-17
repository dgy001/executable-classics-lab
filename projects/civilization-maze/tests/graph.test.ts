import { describe, expect, it } from 'vitest'

import { buildCachedGame, demoGraph, doorById, evidenceSparql, shortestPath } from '../src/graph'

describe('已核验演示图', () => {
  it('在六跳内将鲁迅连到苏轼', () => {
    expect(shortestPath('lu-xun', 'su-shi')).toEqual([
      'lu-xun',
      'huiji-codex',
      'yu-yu',
      'huiji-shunzhi',
      'tao-zongyi',
      'zhilin',
      'su-shi',
    ])
  })

  it('不把真实旁支误当成通关路径', () => {
    const game = buildCachedGame('鲁迅', '苏轼')
    expect(game?.shortestGraphSteps).toBe(6)
    expect(game?.path).not.toContain('red-star')
    expect(game?.path).not.toContain('beijing-letter-paper')
  })

  it('为每道门保留实例 URI 和可执行 SPARQL', () => {
    for (const door of demoGraph.doors) {
      expect(door.evidence.instanceUri).toMatch(/^http:\/\/data\.library\.sh\.cn\/gj\/resource\/instance\//)
      expect(evidenceSparql(door)).toContain(door.evidence.instanceUri)
      expect(evidenceSparql(door)).toContain('creatorOf')
    }
    expect(doorById('zhilin').evidence.shelfMark).toBe('T/9100/0122/(027)')
  })
})

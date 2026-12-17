import { describe, expect, it } from 'vitest'
import { calculateYingBuzu } from '../src/algorithm'
import { escapeHtml } from '../src/render-utils'

describe('两不足算法', () => {
  it('默认案例得到 21 人、羊价 150，并通过两组复核', () => {
    const outcome = calculateYingBuzu({ r1: '5', s1: '45', r2: '7', s2: '3' })
    expect(outcome.ok).toBe(true)
    if (!outcome.ok) return
    expect(outcome.value.people.toExactString()).toBe('21')
    expect(outcome.value.priceFromFirst.toExactString()).toBe('150')
    expect(outcome.value.priceFromSecond.toExactString()).toBe('150')
    expect(outcome.value.verified).toBe(true)
  })

  it('第二组有效数据得到 15 人、物价 100', () => {
    const outcome = calculateYingBuzu({ r1: '4', s1: '40', r2: '6', s2: '10' })
    expect(outcome.ok).toBe(true)
    if (!outcome.ok) return
    expect(outcome.value.people.toExactString()).toBe('15')
    expect(outcome.value.priceFromFirst.toExactString()).toBe('100')
    expect(outcome.value.priceFromSecond.toExactString()).toBe('100')
    expect(outcome.value.priceFromFirst.equals(outcome.value.priceFromSecond)).toBe(true)
    expect(outcome.value.verified).toBe(true)
  })

  it('相同出资率明确报错', () => {
    const outcome = calculateYingBuzu({ r1: '5', s1: '45', r2: '5', s2: '3' })
    expect(outcome.ok).toBe(false)
    if (outcome.ok) return
    expect(outcome.errors.join('')).toContain('第二次每人出资必须大于第一次')
  })

  it('不满足两不足条件时拒绝套用算法', () => {
    const outcome = calculateYingBuzu({ r1: '5', s1: '3', r2: '7', s2: '45' })
    expect(outcome.ok).toBe(false)
    if (outcome.ok) return
    expect(outcome.errors.join('')).toContain('不符合本单元的“两不足”条件')
  })

  it('分数结果保留准确分数与小数近似值', () => {
    const outcome = calculateYingBuzu({ r1: '2', s1: '5', r2: '6', s2: '2' })
    expect(outcome.ok).toBe(true)
    if (!outcome.ok) return
    expect(outcome.value.people.toExactString()).toBe('3/4')
    expect(outcome.value.people.toDisplayString()).toBe('3/4（≈ 0.75）')
    expect(outcome.value.priceFromFirst.toExactString()).toBe('13/2')
    expect(outcome.value.priceFromSecond.toExactString()).toBe('13/2')
    expect(outcome.value.verified).toBe(true)
  })

  it('非正数或非法格式不会产生 NaN', () => {
    const outcome = calculateYingBuzu({ r1: '', s1: '-4', r2: 'x', s2: '3' })
    expect(outcome.ok).toBe(false)
    if (outcome.ok) return
    expect(outcome.errors.length).toBeGreaterThanOrEqual(3)
    expect(outcome.errors.join('')).not.toContain('NaN')
  })

  it('过长输入会被拒绝，不会让页面进入超大整数运算', () => {
    const outcome = calculateYingBuzu({ r1: '1'.repeat(97), s1: '45', r2: '7', s2: '3' })
    expect(outcome.ok).toBe(false)
    if (outcome.ok) return
    expect(outcome.errors.join('')).toContain('数值过长')
  })

  it('用户输入回填 HTML 前会被转义', () => {
    expect(escapeHtml('\"><img src=x onerror=alert(1)>')).toBe(
      '&quot;&gt;&lt;img src=x onerror=alert(1)&gt;',
    )
  })
})

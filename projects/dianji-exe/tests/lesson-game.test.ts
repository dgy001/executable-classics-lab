import { describe, expect, it } from 'vitest'
import { isChallengeInput, matchesTokenChallenge, scoreAnswer } from '../src/lesson-game'

describe('闯关得分与挑战参数', () => {
  it('答对增加 10 XP 和连对，不消耗墨心', () => {
    expect(scoreAnswer({ hearts: 3, xp: 20, streak: 2 }, true)).toEqual({
      hearts: 3,
      xp: 30,
      streak: 3,
    })
  })

  it('答错扣除一颗墨心并清空连对，墨心不会为负数', () => {
    expect(scoreAnswer({ hearts: 2, xp: 20, streak: 4 }, false)).toEqual({
      hearts: 1,
      xp: 20,
      streak: 0,
    })
    expect(scoreAnswer({ hearts: 0, xp: 20, streak: 0 }, false).hearts).toBe(0)
  })

  it('只有挑战卡的四个参数能通过第四关', () => {
    expect(isChallengeInput({ r1: '4', s1: '40', r2: '6', s2: '10' })).toBe(true)
    expect(isChallengeInput({ r1: '4', s1: '40', r2: '6', s2: '11' })).toBe(false)
  })

  it('找数任务不限顺序，减法搭桥任务必须顺序正确', () => {
    expect(matchesTokenChallenge(['7', '5'], ['5', '7'], true)).toBe(true)
    expect(matchesTokenChallenge(['7', '5'], ['7', '5'])).toBe(true)
    expect(matchesTokenChallenge(['5', '7'], ['7', '5'])).toBe(false)
    expect(matchesTokenChallenge(['7'], ['7', '5'])).toBe(false)
  })
})

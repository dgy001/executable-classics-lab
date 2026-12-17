import type { YingBuzuInput } from './algorithm'

export interface LessonScore {
  hearts: number
  xp: number
  streak: number
}

const CHALLENGE_INPUT: YingBuzuInput = {
  r1: '4',
  s1: '40',
  r2: '6',
  s2: '10',
}

export function scoreAnswer(score: LessonScore, correct: boolean): LessonScore {
  if (correct) {
    return {
      hearts: score.hearts,
      xp: score.xp + 10,
      streak: score.streak + 1,
    }
  }

  return {
    hearts: Math.max(0, score.hearts - 1),
    xp: score.xp,
    streak: 0,
  }
}

export function isChallengeInput(values: YingBuzuInput): boolean {
  return (Object.keys(CHALLENGE_INPUT) as Array<keyof YingBuzuInput>).every(
    (key) => values[key].trim() === CHALLENGE_INPUT[key],
  )
}

export function matchesTokenChallenge(placed: string[], expected: string[], unordered = false): boolean {
  if (placed.length !== expected.length) return false
  if (!unordered) return placed.every((token, index) => token === expected[index])
  const sortedExpected = [...expected].sort()
  return [...placed].sort().every((token, index) => token === sortedExpected[index])
}

export class Fraction {
  readonly numerator: bigint
  readonly denominator: bigint

  constructor(numerator: bigint, denominator = 1n) {
    if (denominator === 0n) throw new Error('分母不能为零')
    const sign = denominator < 0n ? -1n : 1n
    const divisor = gcd(abs(numerator), abs(denominator))
    this.numerator = (numerator * sign) / divisor
    this.denominator = abs(denominator) / divisor
  }

  static parse(raw: string): Fraction {
    const value = raw.trim()
    if (!value) throw new Error('请输入数值')
    if (value.length > 96) throw new Error('数值过长，请控制在 96 个字符以内')

    if (/^[+-]?\d+\/\d+$/.test(value)) {
      const [numerator, denominator] = value.split('/')
      return new Fraction(BigInt(numerator), BigInt(denominator))
    }

    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value)) {
      const negative = value.startsWith('-')
      const unsigned = value.replace(/^[+-]/, '')
      const [whole, fractional = ''] = unsigned.split('.')
      const denominator = 10n ** BigInt(fractional.length)
      const numerator = BigInt(`${whole || '0'}${fractional}` || '0')
      return new Fraction(negative ? -numerator : numerator, denominator)
    }

    throw new Error('请输入正数，可使用小数或分数（如 3/2）')
  }

  add(other: Fraction): Fraction {
    return new Fraction(
      this.numerator * other.denominator + other.numerator * this.denominator,
      this.denominator * other.denominator,
    )
  }

  subtract(other: Fraction): Fraction {
    return new Fraction(
      this.numerator * other.denominator - other.numerator * this.denominator,
      this.denominator * other.denominator,
    )
  }

  multiply(other: Fraction): Fraction {
    return new Fraction(this.numerator * other.numerator, this.denominator * other.denominator)
  }

  divide(other: Fraction): Fraction {
    if (other.numerator === 0n) throw new Error('除数不能为零')
    return new Fraction(this.numerator * other.denominator, this.denominator * other.numerator)
  }

  compare(other: Fraction): number {
    const difference = this.numerator * other.denominator - other.numerator * this.denominator
    return difference === 0n ? 0 : difference > 0n ? 1 : -1
  }

  equals(other: Fraction): boolean {
    return this.numerator === other.numerator && this.denominator === other.denominator
  }

  toExactString(): string {
    return this.denominator === 1n
      ? this.numerator.toString()
      : `${this.numerator}/${this.denominator}`
  }

  toApproximation(places = 6): string {
    const value = Number(this.numerator) / Number(this.denominator)
    return value.toFixed(places).replace(/\.?0+$/, '')
  }

  toDisplayString(): string {
    const exact = this.toExactString()
    return this.denominator === 1n ? exact : `${exact}（≈ ${this.toApproximation()}）`
  }
}

function abs(value: bigint): bigint {
  return value < 0n ? -value : value
}

function gcd(left: bigint, right: bigint): bigint {
  let a = left
  let b = right
  while (b !== 0n) {
    const remainder = a % b
    a = b
    b = remainder
  }
  return a || 1n
}

export interface YingBuzuInput {
  r1: string
  s1: string
  r2: string
  s2: string
}

export interface YingBuzuResult {
  inputs: Record<keyof YingBuzuInput, Fraction>
  divisor: Fraction
  dividend: Fraction
  people: Fraction
  priceFromFirst: Fraction
  priceFromSecond: Fraction
  verified: boolean
}

export type CalculationOutcome =
  | { ok: true; value: YingBuzuResult }
  | { ok: false; errors: string[] }

export function calculateYingBuzu(input: YingBuzuInput): CalculationOutcome {
  const parsed = {} as Record<keyof YingBuzuInput, Fraction>
  const labels: Record<keyof YingBuzuInput, string> = {
    r1: '第一次每人出资',
    s1: '第一次不足',
    r2: '第二次每人出资',
    s2: '第二次不足',
  }
  const errors: string[] = []

  for (const key of Object.keys(input) as Array<keyof YingBuzuInput>) {
    try {
      parsed[key] = Fraction.parse(input[key])
      if (parsed[key].compare(new Fraction(0n)) <= 0) errors.push(`${labels[key]}必须为正数`)
    } catch (error) {
      errors.push(`${labels[key]}：${error instanceof Error ? error.message : '格式错误'}`)
    }
  }

  if (errors.length > 0) return { ok: false, errors }

  if (parsed.r2.compare(parsed.r1) <= 0) {
    errors.push('第二次每人出资必须大于第一次，才能使用“两不足”算法')
  }
  if (parsed.s1.compare(parsed.s2) <= 0) {
    errors.push('第一次不足必须大于第二次不足；否则不符合本单元的“两不足”条件')
  }
  if (errors.length > 0) return { ok: false, errors }

  const divisor = parsed.r2.subtract(parsed.r1)
  const dividend = parsed.s1.subtract(parsed.s2)
  const people = dividend.divide(divisor)
  const priceFromFirst = parsed.r1.multiply(people).add(parsed.s1)
  const priceFromSecond = parsed.r2.multiply(people).add(parsed.s2)

  return {
    ok: true,
    value: {
      inputs: parsed,
      divisor,
      dividend,
      people,
      priceFromFirst,
      priceFromSecond,
      verified: priceFromFirst.equals(priceFromSecond),
    },
  }
}

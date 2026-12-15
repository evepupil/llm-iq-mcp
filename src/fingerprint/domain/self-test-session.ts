import type { Analysis, Challenge, Output } from 'lmfpd-sdk'

/**
 * 「测当前模型」的一次测试会话：3 道题，逐题收答案，收齐后打分。
 *
 * 题目可以按任意顺序、并行提交（每题交给一个子代理时就是这样）。
 * 收齐之前，同一道题可以重交，以最后一次为准；收齐之后会话锁定。
 */

export const QUESTIONS_PER_SESSION = 3

/** 与 dubias 计分规则一致：有效整数少于 max(80, ⌈0.55N⌉) 的回答不参与评分。 */
export function minimumNumbers(expectedCount: number): number {
  return Math.max(80, Math.ceil(expectedCount * 0.55))
}

export interface SelfTestSession {
  readonly id: string
  /** 主代理给这次测试起的名字，例如 `sonnet`。 */
  readonly label: string | null
  /** 客户端声称在用的模型，用来核对结果。 */
  readonly claimedModel: string | null
  readonly createdAt: number
  readonly challenges: readonly Challenge[]
  /** 与 challenges 一一对应；null 表示这道题还没有合格答案。 */
  readonly answers: (string | null)[]
  /** 收齐并打分成功后缓存的结果。 */
  analysis: Analysis | null
}

export type SubmitOutcome =
  | { readonly kind: 'invalid_question'; readonly questionCount: number }
  | { readonly kind: 'already_complete' }
  | {
      readonly kind: 'too_few_numbers'
      readonly found: number
      readonly minimum: number
      readonly expected: number
    }
  | {
      readonly kind: 'accepted'
      readonly found: number
      readonly expected: number
      /** 还没交的题号（从 1 开始）。为空表示已收齐。 */
      readonly pending: number[]
    }

export function createSession(input: {
  id: string
  label: string | null
  claimedModel: string | null
  createdAt: number
  challenges: readonly Challenge[]
}): SelfTestSession {
  return { ...input, answers: input.challenges.map(() => null), analysis: null }
}

/** 还没交的题号，从 1 开始。 */
export function pendingQuestions(session: SelfTestSession): number[] {
  return session.answers.flatMap((answer, index) => (answer === null ? [index + 1] : []))
}

export function isComplete(session: SelfTestSession): boolean {
  return pendingQuestions(session).length === 0
}

/**
 * 收一道题的答案（题号从 1 开始）。合格就写进会话；不合格不改动会话。
 * `parse` 用 dubias 的解析规则数出回答里的有效整数。
 */
export function submitAnswer(
  session: SelfTestSession,
  question: number,
  text: string,
  parse: (text: string) => readonly number[],
): SubmitOutcome {
  const challenge = Number.isInteger(question) ? session.challenges[question - 1] : undefined
  if (challenge === undefined) return { kind: 'invalid_question', questionCount: session.challenges.length }
  if (isComplete(session)) return { kind: 'already_complete' }

  const expected = challenge.expected_count
  const found = parse(text).length
  const minimum = minimumNumbers(expected)
  if (found < minimum) return { kind: 'too_few_numbers', found, minimum, expected }

  session.answers[question - 1] = text
  return { kind: 'accepted', found, expected, pending: pendingQuestions(session) }
}

/** 收齐后交给检测器的输入。 */
export function sessionOutputs(session: SelfTestSession): Output[] {
  return session.challenges.map((challenge, index) => ({
    text: session.answers[index] ?? '',
    expected_count: challenge.expected_count,
  }))
}

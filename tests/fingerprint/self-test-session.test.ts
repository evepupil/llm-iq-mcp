import { describe, expect, it } from 'vitest'
import {
  createSession,
  isComplete,
  minimumNumbers,
  pendingQuestions,
  sessionOutputs,
  submitAnswer,
} from '../../src/fingerprint/domain/self-test-session.js'
import { fakeChallenges, numbers, parseCsv } from './fixtures.js'

function newSession() {
  return createSession({
    id: 's1',
    label: null,
    claimedModel: null,
    createdAt: 0,
    challenges: fakeChallenges(3),
  })
}

describe('minimumNumbers', () => {
  it('follows the dubias rule max(80, ceil(0.55 N))', () => {
    expect(minimumNumbers(300)).toBe(165)
    expect(minimumNumbers(100)).toBe(80)
  })
})

describe('submitAnswer', () => {
  it('accepts answers in any order and reports what is pending', () => {
    const session = newSession()
    expect(submitAnswer(session, 2, numbers(301), parseCsv)).toMatchObject({
      kind: 'accepted',
      pending: [1, 3],
    })
    expect(submitAnswer(session, 3, numbers(302), parseCsv)).toMatchObject({ kind: 'accepted', pending: [1] })
    expect(isComplete(session)).toBe(false)
    expect(submitAnswer(session, 1, numbers(300), parseCsv)).toMatchObject({ kind: 'accepted', pending: [] })
    expect(isComplete(session)).toBe(true)
  })

  it('rejects an answer with too few integers and leaves the question open', () => {
    const session = newSession()
    expect(submitAnswer(session, 1, numbers(100), parseCsv)).toEqual({
      kind: 'too_few_numbers',
      found: 100,
      minimum: 165,
      expected: 300,
    })
    expect(pendingQuestions(session)).toEqual([1, 2, 3])
  })

  it('rejects question numbers outside the session', () => {
    const session = newSession()
    for (const question of [0, 4, 1.5]) {
      expect(submitAnswer(session, question, numbers(300), parseCsv)).toEqual({
        kind: 'invalid_question',
        questionCount: 3,
      })
    }
  })

  it('lets a question be answered again before the session completes', () => {
    const session = newSession()
    submitAnswer(session, 1, numbers(300), parseCsv)
    submitAnswer(session, 1, numbers(290), parseCsv)
    expect(sessionOutputs(session)[0]).toEqual({ text: numbers(290), expected_count: 300 })
  })

  it('locks the session once complete', () => {
    const session = newSession()
    for (const question of [1, 2, 3]) submitAnswer(session, question, numbers(300), parseCsv)
    expect(submitAnswer(session, 1, numbers(300), parseCsv)).toEqual({ kind: 'already_complete' })
  })
})

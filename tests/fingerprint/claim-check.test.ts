import { describe, expect, it } from 'vitest'
import { checkClaim } from '../../src/fingerprint/domain/claim-check.js'
import { fakeAnalysis } from './fixtures.js'

describe('checkClaim', () => {
  const { results } = fakeAnalysis(['claude-opus-5.5', 'claude-fable-5.2', 'gpt-6.2-sol'])

  it('matches when the claimed model ranks first', () => {
    expect(checkClaim('claude-opus-5-5', results)).toEqual({
      claimed: 'claude-opus-5-5',
      matchedId: 'claude-opus-5.5',
      rank: 1,
      verdict: 'match',
    })
  })

  it('reports the rank when the claimed model is not first', () => {
    expect(checkClaim('gpt-6.2-sol', results)).toMatchObject({ rank: 3, verdict: 'mismatch' })
  })

  it('cannot check a model outside the bank', () => {
    expect(checkClaim('sonnet', results)).toMatchObject({
      matchedId: null,
      rank: null,
      verdict: 'not_in_bank',
    })
  })

  it('cannot check without a ranking', () => {
    expect(checkClaim('claude-opus-5-5', [])).toMatchObject({ verdict: 'unscored' })
  })
})

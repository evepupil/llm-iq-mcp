import { describe, expect, it } from 'vitest'
import { matchModel } from '../../src/fingerprint/domain/model-match.js'

const BANK = [
  'claude-opus-5.5',
  'claude-opus-5',
  'claude-fable-5.2',
  'gpt-6.2-sol',
  'qwen3.8-max-0902',
  'gpt-6-sol',
]

describe('matchModel', () => {
  it.each([
    ['claude-opus-5.5', 'claude-opus-5.5'],
    ['claude-opus-5-5', 'claude-opus-5.5'],
    ['Claude Opus 5.5', 'claude-opus-5.5'],
    ['anthropic/claude-opus-5.5', 'claude-opus-5.5'],
    ['claude-opus-5-5[1m]', 'claude-opus-5.5'],
    ['claude-opus-5-5-20261101', 'claude-opus-5.5'],
    ['claude-opus-5-5@20261101', 'claude-opus-5.5'],
    ['claude-opus-5-5-thinking', 'claude-opus-5.5'],
    ['gpt-6.2-sol-high', 'gpt-6.2-sol'],
    ['qwen3.8-max-0902', 'qwen3.8-max-0902'],
  ])('matches %s to %s', (claimed, expected) => {
    expect(matchModel(claimed, BANK)).toBe(expected)
  })

  it('does not guess a nearby version', () => {
    expect(matchModel('claude-opus-5-6', BANK)).toBeNull()
    expect(matchModel('gpt-6-sol-mini', BANK)).toBeNull()
  })

  it('returns null for aliases and empty input', () => {
    expect(matchModel('opus', BANK)).toBeNull()
    expect(matchModel('  ', BANK)).toBeNull()
  })

  it('keeps an exact bank id even when it ends with a decoration word', () => {
    expect(matchModel('qwen3.8-max', ['qwen3.8', 'qwen3.8-max'])).toBe('qwen3.8-max')
  })
})

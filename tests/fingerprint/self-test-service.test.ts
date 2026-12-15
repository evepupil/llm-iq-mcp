import type { Analysis, Output } from 'lmfpd-sdk'
import { describe, expect, it, vi } from 'vitest'
import type { SelfTestSession } from '../../src/fingerprint/domain/self-test-session.js'
import {
  DetectorProvider,
  type FingerprintDetector,
} from '../../src/fingerprint/services/detector-provider.js'
import { SelfTestService } from '../../src/fingerprint/services/self-test-service.js'
import { SessionStore } from '../../src/fingerprint/services/session-store.js'
import { fakeAnalysis, fakeChallenges, numbers, parseCsv } from './fixtures.js'

function setup(load?: () => Promise<FingerprintDetector>) {
  const analyze = vi.fn(
    (_outputs: Output[]): Analysis => fakeAnalysis(['claude-opus-5.5', 'claude-fable-5.2']),
  )
  const detector = new DetectorProvider(load ?? (async () => ({ builtAt: 'test', analyze })))
  let counter = 0
  const service = new SelfTestService({
    store: new SessionStore<SelfTestSession>({ ttlMs: 60_000, maxSize: 10, now: () => 0 }),
    detector,
    generateChallenges: fakeChallenges,
    parseNumbers: parseCsv,
    newId: () => `fp-${++counter}`,
    now: () => 0,
  })
  return { service, analyze }
}

async function answerAll(service: SelfTestService, sessionId: string) {
  await service.submit({ sessionId, question: 1, answer: numbers(300) })
  await service.submit({ sessionId, question: 2, answer: numbers(301) })
  return service.submit({ sessionId, question: 3, answer: numbers(302) })
}

describe('SelfTestService', () => {
  it('scores once all answers are in and checks the claimed model', async () => {
    const { service, analyze } = setup()
    const session = service.start({ label: ' opus ', claimedModel: 'claude-opus-5-5' })
    expect(session).toMatchObject({ label: 'opus', claimedModel: 'claude-opus-5-5' })

    const last = await answerAll(service, session.id)
    expect(last.kind === 'submitted' && last.score?.kind).toBe('scored')
    if (last.kind === 'submitted' && last.score?.kind === 'scored') {
      expect(last.score.claim).toMatchObject({ verdict: 'match', rank: 1 })
    }
    expect(analyze).toHaveBeenCalledTimes(1)
    expect(analyze.mock.calls[0]?.[0].map((output) => output.expected_count)).toEqual([300, 301, 302])
  })

  it('does not score before the session is complete', async () => {
    const { service, analyze } = setup()
    const session = service.start({})
    const result = await service.submit({ sessionId: session.id, question: 1, answer: numbers(300) })
    expect(result.kind === 'submitted' && result.score).toBeNull()
    expect(await service.report([session.id])).toMatchObject([{ kind: 'pending', pending: [2, 3] }])
    expect(analyze).not.toHaveBeenCalled()
  })

  it('caches the analysis across reports', async () => {
    const { service, analyze } = setup()
    const session = service.start({})
    await answerAll(service, session.id)
    await service.report([session.id])
    expect(analyze).toHaveBeenCalledTimes(1)
  })

  it('reports unknown sessions', async () => {
    const { service } = setup()
    expect(await service.submit({ sessionId: 'nope', question: 1, answer: '1' })).toEqual({
      kind: 'not_found',
      sessionId: 'nope',
    })
    expect(await service.report(['nope'])).toEqual([{ kind: 'not_found', sessionId: 'nope' }])
  })

  it('turns a data loading failure into a retryable result', async () => {
    let attempts = 0
    const { service } = setup(async () => {
      attempts += 1
      if (attempts === 1) throw new Error('network down')
      return { builtAt: 'test', analyze: () => fakeAnalysis(['claude-opus-5.5']) }
    })
    const session = service.start({})
    const last = await answerAll(service, session.id)
    expect(last.kind === 'submitted' && last.score).toMatchObject({ kind: 'failed', error: 'network down' })
    expect(await service.report([session.id])).toMatchObject([{ kind: 'scored' }])
  })
})

describe('SessionStore', () => {
  it('drops expired sessions and evicts the oldest past the limit', () => {
    let now = 0
    const store = new SessionStore<{ id: string; createdAt: number }>({
      ttlMs: 100,
      maxSize: 2,
      now: () => now,
    })
    store.add({ id: 'a', createdAt: 0 })
    store.add({ id: 'b', createdAt: 10 })
    store.add({ id: 'c', createdAt: 20 })
    expect(store.get('a')).toBeUndefined()
    expect(store.get('b')).toBeDefined()
    now = 115
    expect(store.get('b')).toBeUndefined()
    expect(store.get('c')).toBeDefined()
  })
})

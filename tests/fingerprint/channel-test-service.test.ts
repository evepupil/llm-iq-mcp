import type { DetectConfig, DetectOptions, DetectResult, Sample } from 'lmfpd-sdk'
import { describe, expect, it, vi } from 'vitest'
import type { ChannelEntry } from '../../src/fingerprint/domain/channel.js'
import type { ProgressSnapshot } from '../../src/fingerprint/domain/channel-progress.js'
import { summarizeProgress } from '../../src/fingerprint/domain/channel-progress.js'
import { ChannelTestService } from '../../src/fingerprint/services/channel-test-service.js'
import { type ChannelDetector, DetectorProvider } from '../../src/fingerprint/services/detector-provider.js'
import { fakeAnalysis } from './fixtures.js'

const KEY = 'sk-secret-123456'
const RELAY: ChannelEntry = {
  name: 'relay',
  baseUrl: 'https://relay.test/v1',
  apiKey: KEY,
  api: null,
  models: ['claude-opus-5-5'],
}

function sample(state: Sample['state'], count: number, expected = 300, error: string | null = null): Sample {
  return {
    state,
    text: '',
    raw_text: '',
    count,
    expected_count: expected,
    first_byte_ms: null,
    response_model: null,
    response_id: null,
    error,
  }
}

function setup(detect: (config: DetectConfig, options?: DetectOptions) => Promise<DetectResult>) {
  let now = 0
  const detector: ChannelDetector = { builtAt: 'test', analyze: () => fakeAnalysis([]), detect }
  const service = new ChannelTestService({
    detector: new DetectorProvider(async () => detector),
    loadChannels: async () => ({ channels: [RELAY], errors: [] }),
    now: () => now,
  })
  return { service, tick: (ms: number) => (now += ms) }
}

describe('summarizeProgress', () => {
  it('sums received integers, capped at the requested count', () => {
    const snapshot = summarizeProgress([
      sample('complete', 320, 300),
      undefined,
      sample('streaming', 50, 310),
    ])
    expect(snapshot).toEqual({
      received: 350,
      total: 610,
      message: 'Q1 complete 320/300 · Q3 streaming 50/310',
      signature: 'complete,streaming',
    })
  })
})

describe('ChannelTestService', () => {
  it('runs one round with the configured channel and checks the requested model', async () => {
    const detect = vi.fn(
      async (_config: DetectConfig): Promise<DetectResult> => ({
        challenges: [],
        samples: [],
        analysis: fakeAnalysis(['claude-sonnet-5.5', 'claude-opus-5.5']),
        error: null,
      }),
    )
    const { service } = setup(detect)
    const outcome = await service.test({ channel: 'relay' })
    expect(detect.mock.calls[0]?.[0]).toEqual({
      baseUrl: 'https://relay.test/v1',
      apiKey: KEY,
      model: 'claude-opus-5-5',
      api: 'chat_completions',
    })
    expect(outcome).toMatchObject({ kind: 'done', claim: { verdict: 'mismatch', rank: 2 } })
  })

  it('removes the key from every error it returns', async () => {
    const { service } = setup(async () => ({
      challenges: [],
      samples: [sample('failed', 0, 300, `401 for key ${KEY}`)],
      analysis: null,
      error: `rejected ${KEY}`,
    }))
    const outcome = await service.test({ channel: 'relay' })
    expect(JSON.stringify(outcome.kind === 'done' ? outcome.result : null)).not.toContain(KEY)

    const invalid = setup(async () => {
      throw new Error(`bad config ${KEY}`)
    })
    expect(await invalid.service.test({ channel: 'relay' })).toEqual({
      kind: 'invalid',
      error: 'bad config ***',
    })
  })

  it('reports unresolved parameters without calling the API', async () => {
    const detect = vi.fn()
    const { service } = setup(detect)
    expect(await service.test({ model: 'x' })).toMatchObject({ kind: 'invalid' })
    expect(detect).not.toHaveBeenCalled()
  })

  it('throttles progress while the state stays the same', async () => {
    const progress: ProgressSnapshot[] = []
    let tick = (_ms: number) => 0
    const { service, tick: advance } = setup(async (_config, options) => {
      const emit = (index: number, value: Sample) => options?.onSample?.(index, value)
      emit(0, sample('streaming', 10))
      tick(200)
      emit(0, sample('streaming', 20)) // 同一状态、间隔不足：不推送
      tick(1000)
      emit(0, sample('streaming', 30)) // 间隔够了：推送
      emit(0, sample('complete', 300)) // 状态变了：立即推送
      return { challenges: [], samples: [], analysis: null, error: 'x' }
    })
    tick = advance
    await service.test({ channel: 'relay' }, { onProgress: (snapshot) => progress.push(snapshot) })
    expect(progress.map((snapshot) => snapshot.received)).toEqual([10, 30, 300])
  })
})

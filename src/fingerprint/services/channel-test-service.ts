import type { DetectConfig, DetectOptions, DetectResult, Sample } from 'lmfpd-sdk'
import {
  type ChannelRequest,
  type ParsedChannels,
  type ResolvedChannel,
  redactSecret,
  resolveChannel,
} from '../domain/channel.js'
import { type ProgressSnapshot, summarizeProgress } from '../domain/channel-progress.js'
import { type ClaimCheck, checkClaim } from '../domain/claim-check.js'
import type { ChannelDetector, DetectorProvider } from './detector-provider.js'

/** 同一状态下两次进度推送的最小间隔；状态变化时立即推送。 */
const PROGRESS_INTERVAL_MS = 1000

export interface ChannelTestDeps {
  readonly detector: DetectorProvider<ChannelDetector>
  readonly loadChannels: () => Promise<ParsedChannels>
  readonly now: () => number
}

export type ChannelTestOutcome =
  | { readonly kind: 'invalid'; readonly error: string }
  | {
      readonly kind: 'done'
      readonly channel: ResolvedChannel
      /** 所有文字字段已去掉 Key。 */
      readonly result: DetectResult
      readonly claim: ClaimCheck | null
    }

export interface ChannelTestOptions {
  readonly signal?: AbortSignal | undefined
  readonly onProgress?: ((progress: ProgressSnapshot) => void) | undefined
}

/** 用例：请求某个 API 渠道跑一轮指纹检测（3 道题），推送进度，核对所填模型。 */
export class ChannelTestService {
  readonly #deps: ChannelTestDeps

  constructor(deps: ChannelTestDeps) {
    this.#deps = deps
  }

  listChannels(): Promise<ParsedChannels> {
    return this.#deps.loadChannels()
  }

  async test(request: ChannelRequest, options: ChannelTestOptions = {}): Promise<ChannelTestOutcome> {
    const { channels } = await this.#deps.loadChannels()
    const resolution = resolveChannel(request, channels)
    if (!resolution.ok) return { kind: 'invalid', error: resolution.error }
    const { channel } = resolution

    const detector = await this.#deps.detector.get()
    const config: DetectConfig = {
      baseUrl: channel.baseUrl,
      apiKey: channel.apiKey,
      model: channel.model,
      api: channel.api,
      ...(channel.effort === null ? {} : { effort: channel.effort }),
      ...(channel.timeoutSeconds === null ? {} : { timeout: channel.timeoutSeconds }),
    }
    const detectOptions: DetectOptions = {
      ...(options.signal === undefined ? {} : { signal: options.signal }),
      ...(options.onProgress === undefined ? {} : { onSample: this.#progressReporter(options.onProgress) }),
    }

    let result: DetectResult
    try {
      result = await detector.detect(config, detectOptions)
    } catch (error) {
      // SDK 只在参数不合法时抛错。
      const message = error instanceof Error ? error.message : String(error)
      return { kind: 'invalid', error: redactSecret(message, channel.apiKey) }
    }
    const claim = result.analysis === null ? null : checkClaim(channel.model, result.analysis.results)
    return { kind: 'done', channel, result: redactResult(result, channel.apiKey), claim }
  }

  /** 把 SDK 的逐条状态变化合并成节流后的整体进度。 */
  #progressReporter(
    onProgress: (progress: ProgressSnapshot) => void,
  ): (index: number, sample: Sample) => void {
    const samples: (Sample | undefined)[] = []
    let lastSignature = ''
    let lastSentAt = Number.NEGATIVE_INFINITY
    return (index, sample) => {
      samples[index] = sample
      const snapshot = summarizeProgress(samples)
      const now = this.#deps.now()
      if (snapshot.signature === lastSignature && now - lastSentAt < PROGRESS_INTERVAL_MS) return
      lastSignature = snapshot.signature
      lastSentAt = now
      onProgress(snapshot)
    }
  }
}

function redactResult(result: DetectResult, apiKey: string): DetectResult {
  const redact = (text: string | null) => (text === null ? null : redactSecret(text, apiKey))
  return {
    ...result,
    error: redact(result.error),
    samples: result.samples.map((sample) => ({ ...sample, error: redact(sample.error) })),
  }
}

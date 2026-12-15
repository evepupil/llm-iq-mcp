import type { Analysis, Output } from 'lmfpd-sdk'
import { type ClaimCheck, checkClaim } from '../domain/claim-check.js'
import type { DetectorProvider } from './detector-provider.js'

export interface ScoredReplies {
  readonly analysis: Analysis
  readonly claim: ClaimCheck | null
}

/** 用例：给现成的回答（例如从别的聊天里复制来的）直接打分，不开会话。 */
export class ScoreService {
  readonly #detector: DetectorProvider

  constructor(detector: DetectorProvider) {
    this.#detector = detector
  }

  /** 参考数据加载失败时抛错，由工具层转成错误结果。 */
  async score(replies: Output[], claimedModel?: string | undefined): Promise<ScoredReplies> {
    const detector = await this.#detector.get()
    const analysis = detector.analyze(replies)
    const claimed = claimedModel?.trim()
    return { analysis, claim: claimed ? checkClaim(claimed, analysis.results) : null }
  }
}

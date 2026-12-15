import type { AnalysisResult } from 'lmfpd-sdk'
import { matchModel } from './model-match.js'

/**
 * 自称模型与检测结果的核对结论。
 * - match：自称模型在候选里排第 1
 * - mismatch：自称模型在参考库里，但没排第 1
 * - not_in_bank：参考库里找不到自称模型，无法核对
 * - unscored：这次没有排名（有效回答不够等），无法核对
 */
export type ClaimVerdict = 'match' | 'mismatch' | 'not_in_bank' | 'unscored'

export interface ClaimCheck {
  readonly claimed: string
  /** 对上的参考库 id。 */
  readonly matchedId: string | null
  /** 自称模型在候选里的名次，从 1 开始。 */
  readonly rank: number | null
  readonly verdict: ClaimVerdict
}

export function checkClaim(claimed: string, results: readonly AnalysisResult[]): ClaimCheck {
  if (results.length === 0) return { claimed, matchedId: null, rank: null, verdict: 'unscored' }
  const matchedId = matchModel(
    claimed,
    results.map((result) => result.model),
  )
  if (matchedId === null) return { claimed, matchedId: null, rank: null, verdict: 'not_in_bank' }
  const rank = results.findIndex((result) => result.model === matchedId) + 1
  return { claimed, matchedId, rank, verdict: rank === 1 ? 'match' : 'mismatch' }
}

import type { Sample } from 'lmfpd-sdk'

/**
 * 测渠道时把 3 条请求的状态汇总成一条进度，转成 MCP 进度通知。纯逻辑。
 */
export interface ProgressSnapshot {
  /** 已收到的有效整数（每题最多算到要求的个数）。 */
  readonly received: number
  /** 3 道题要求的整数总数。 */
  readonly total: number
  /** 例如 `Q1 streaming 120/312 · Q2 waiting · Q3 complete 300/300`。 */
  readonly message: string
  /** 只由各题状态组成；状态变了就该立刻推送一次。 */
  readonly signature: string
}

const SHOWS_COUNT = new Set<Sample['state']>(['streaming', 'complete', 'truncated'])

export function summarizeProgress(samples: readonly (Sample | undefined)[]): ProgressSnapshot {
  let received = 0
  let total = 0
  const parts: string[] = []
  const states: string[] = []
  samples.forEach((sample, index) => {
    if (sample === undefined) return
    received += Math.min(sample.count, sample.expected_count)
    total += sample.expected_count
    states.push(sample.state)
    const count = SHOWS_COUNT.has(sample.state) ? ` ${sample.count}/${sample.expected_count}` : ''
    parts.push(`Q${index + 1} ${sample.state}${count}`)
  })
  return { received, total, message: parts.join(' · '), signature: states.join(',') }
}

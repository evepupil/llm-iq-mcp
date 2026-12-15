import { homedir } from 'node:os'
import { join } from 'node:path'
import type { LoadOptions } from 'lmfpd-sdk'

/** 从环境变量读出的运行配置。变量说明见 docs/技术设计.md「运行配置」。 */
export interface RuntimeConfig {
  /** 参考数据来源：本地目录，或多个 URL；undefined 表示用 SDK 默认（官网 → 国内镜像）。 */
  readonly dataSource: string | readonly string[] | undefined
  /** 参考数据缓存文件；undefined 表示用 SDK 默认位置。 */
  readonly cacheFile: string | undefined
  /** 渠道配置文件路径。 */
  readonly channelsFile: string
}

export function readRuntimeConfig(env: NodeJS.ProcessEnv): RuntimeConfig {
  const sources = (env.LLM_IQ_DATA_SOURCE ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  const cacheFile = env.LLM_IQ_CACHE?.trim()
  return {
    dataSource: sources.length === 0 ? undefined : sources.length === 1 ? sources[0] : sources,
    cacheFile: cacheFile || undefined,
    channelsFile: env.LLM_IQ_CHANNELS?.trim() || join(homedir(), '.llm-iq-mcp', 'channels.json'),
  }
}

/** 转成 lmfpd-sdk 的加载参数；没配的项不传，交给 SDK 默认值。 */
export function toLoadOptions(config: RuntimeConfig): LoadOptions {
  return {
    ...(config.dataSource === undefined ? {} : { source: config.dataSource }),
    ...(config.cacheFile === undefined ? {} : { cache: config.cacheFile }),
  }
}

import { z } from 'zod'

/**
 * 渠道（中转站、第三方 API）参数的解析规则，纯逻辑。
 * 参数来源有两种：对话里直接给 url / key / model，或配置文件里的渠道名。
 */

/** 与 lmfpd-sdk 的 `api` 取值一致。 */
export const CHANNEL_APIS = ['chat_completions', 'responses', 'messages', 'gemini'] as const
export type ChannelApi = (typeof CHANNEL_APIS)[number]

/** 大多数中转站兼容 OpenAI Chat Completions，没指定协议时用它。 */
export const DEFAULT_CHANNEL_API: ChannelApi = 'chat_completions'

export interface ChannelEntry {
  readonly name: string
  readonly baseUrl: string
  readonly apiKey: string
  readonly api: ChannelApi | null
  readonly models: readonly string[]
}

export interface ChannelRequest {
  readonly channel?: string | undefined
  readonly baseUrl?: string | undefined
  readonly apiKey?: string | undefined
  readonly model?: string | undefined
  readonly api?: ChannelApi | undefined
  readonly effort?: string | undefined
  readonly timeoutSeconds?: number | undefined
}

export interface ResolvedChannel {
  /** 配置文件里的渠道名；对话里直接给参数时为 null。 */
  readonly name: string | null
  readonly baseUrl: string
  readonly apiKey: string
  readonly model: string
  readonly api: ChannelApi
  readonly effort: string | null
  readonly timeoutSeconds: number | null
}

export type Resolution =
  { readonly ok: true; readonly channel: ResolvedChannel } | { readonly ok: false; readonly error: string }

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

/** 把一次检测请求和配置里的渠道合成最终参数；缺什么就报什么，方便模型去问用户。 */
export function resolveChannel(request: ChannelRequest, channels: readonly ChannelEntry[]): Resolution {
  const channelName = clean(request.channel)
  let entry: ChannelEntry | undefined
  if (channelName !== undefined) {
    entry = channels.find((candidate) => candidate.name.toLowerCase() === channelName.toLowerCase())
    if (entry === undefined) {
      const known = channels.map((candidate) => candidate.name)
      return {
        ok: false,
        error: `Channel "${channelName}" is not configured. ${known.length > 0 ? `Configured channels: ${known.join(', ')}.` : 'No channels are configured.'}`,
      }
    }
  }

  const baseUrl = clean(request.baseUrl) ?? entry?.baseUrl
  const apiKey = clean(request.apiKey) ?? entry?.apiKey
  let model = clean(request.model)
  if (model === undefined && entry !== undefined && entry.models.length === 1) model = entry.models[0]

  const missing = [
    baseUrl === undefined ? 'base_url' : null,
    apiKey === undefined ? 'api_key' : null,
    model === undefined ? 'model' : null,
  ].filter((name) => name !== null)
  if (baseUrl === undefined || apiKey === undefined || model === undefined) {
    const hint =
      entry !== undefined && entry.models.length > 1
        ? ` Channel "${entry.name}" lists: ${entry.models.join(', ')}.`
        : ''
    return { ok: false, error: `Missing ${missing.join(', ')}.${hint}` }
  }
  if (!isHttpUrl(baseUrl)) return { ok: false, error: `base_url must be an http(s) URL, got "${baseUrl}".` }

  return {
    ok: true,
    channel: {
      name: entry?.name ?? null,
      baseUrl,
      apiKey,
      model,
      api: request.api ?? entry?.api ?? DEFAULT_CHANNEL_API,
      effort: clean(request.effort) ?? null,
      timeoutSeconds: request.timeoutSeconds ?? null,
    },
  }
}

/** 把文本里出现的 Key 换成 ***，用于报告、错误信息和日志。太短的值不替换，免得误伤正常文字。 */
export function redactSecret(text: string, secret: string): string {
  return secret.length >= 6 ? text.split(secret).join('***') : text
}

const channelFileSchema = z.object({
  channels: z.record(
    z.string(),
    z.object({
      base_url: z.string(),
      api_key: z.string(),
      api: z.enum(CHANNEL_APIS).optional(),
      models: z.array(z.string()).optional(),
    }),
  ),
})

export interface ParsedChannels {
  readonly channels: readonly ChannelEntry[]
  /** 配置有问题时的说明；有错的渠道跳过，其余照常可用。 */
  readonly errors: readonly string[]
}

const ENV_PREFIX = 'env:'

/**
 * 解析渠道配置文件内容。`api_key` 写成 `env:变量名` 时从环境变量读，Key 就不用明文放在文件里。
 */
export function parseChannelFile(
  raw: unknown,
  env: Readonly<Record<string, string | undefined>>,
): ParsedChannels {
  const parsed = channelFileSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      channels: [],
      errors: [
        `Invalid channel file: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`,
      ],
    }
  }
  const channels: ChannelEntry[] = []
  const errors: string[] = []
  for (const [name, item] of Object.entries(parsed.data.channels)) {
    let apiKey = item.api_key.trim()
    if (apiKey.startsWith(ENV_PREFIX)) {
      const variable = apiKey.slice(ENV_PREFIX.length).trim()
      apiKey = env[variable]?.trim() ?? ''
      if (!apiKey) {
        errors.push(`Channel "${name}": environment variable ${variable} is not set.`)
        continue
      }
    }
    if (!isHttpUrl(item.base_url.trim())) {
      errors.push(`Channel "${name}": base_url must be an http(s) URL.`)
      continue
    }
    channels.push({
      name,
      baseUrl: item.base_url.trim(),
      apiKey,
      api: item.api ?? null,
      models: (item.models ?? []).map((model) => model.trim()).filter(Boolean),
    })
  }
  return { channels, errors }
}

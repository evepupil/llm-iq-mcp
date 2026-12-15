/**
 * 把客户端或用户给出的模型名，对到参考库里的模型 id。
 *
 * 参考库 id 形如 `claude-opus-5.5`、`gpt-6.2-sol`；客户端常见写法有
 * `claude-opus-5-5`、`anthropic/claude-opus-5.5`、`claude-opus-5-5[1m]`、
 * `claude-opus-5-5-20261101`、`claude-opus-5-5-thinking`。
 * 比较时去掉分隔符和这些「装饰」，只认完全相同，不做模糊猜测：猜错比认不出更糟。
 */

/** 中转站常给模型名加的后缀，去掉后仍是同一个模型。 */
const DECORATIONS = new Set([
  'thinking',
  'nothinking',
  'think',
  'reasoning',
  'latest',
  'fast',
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
])

const DATE_TOKEN = /^\d{8}$/

/** 只留小写字母和数字：`claude-opus-5.5` 与 `claude-opus-5-5` 得到同一个键。 */
function compact(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '')
}

/** 依次去掉末尾的日期或装饰词，得到从「原样」到「最精简」的若干候选键。 */
function claimedKeys(claimed: string): string[] {
  let base = claimed.trim().toLowerCase()
  base = base.slice(base.lastIndexOf('/') + 1) // 去掉 `anthropic/` 这类服务商前缀
  base = base.replace(/\[[^\]]*\]$/, '') // 去掉 `[1m]` 这类上下文标记
  base = base.replace(/@\d{8}$/, '') // Vertex 风格的 `@20261101`
  const tokens = base.split(/[-_:\s]+/).filter(Boolean)
  const keys: string[] = []
  while (tokens.length > 0) {
    keys.push(compact(tokens.join('-')))
    const last = tokens.at(-1) ?? ''
    if (!DATE_TOKEN.test(last) && !DECORATIONS.has(last)) break
    tokens.pop()
  }
  return keys.filter(Boolean)
}

/** 返回匹配到的参考库 id；对不上时返回 null。 */
export function matchModel(claimed: string, candidates: readonly string[]): string | null {
  const byKey = new Map<string, string>()
  for (const id of candidates) {
    const key = compact(id)
    if (!byKey.has(key)) byKey.set(key, id)
  }
  for (const key of claimedKeys(claimed)) {
    const hit = byKey.get(key)
    if (hit !== undefined) return hit
  }
  return null
}

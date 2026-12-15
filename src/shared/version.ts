import { readFileSync } from 'node:fs'

/** 读 package.json 的版本号。src/ 和 dist/ 下相对路径相同，开发和发布后都能读到。 */
export function packageVersion(): string {
  try {
    const raw = readFileSync(new URL('../../package.json', import.meta.url), 'utf8')
    const version: unknown = (JSON.parse(raw) as { version?: unknown }).version
    return typeof version === 'string' ? version : '0.0.0'
  } catch {
    return '0.0.0'
  }
}

import { readFile } from 'node:fs/promises'
import { type ParsedChannels, parseChannelFile } from '../domain/channel.js'

/**
 * 渠道配置文件。每次用到都重新读，用户改了文件不用重启 MCP。
 * 文件不存在不算错（只是没配渠道）；读不了或不是合法 JSON 才报错。
 */
export class ChannelConfigSource {
  readonly path: string
  readonly #env: Readonly<Record<string, string | undefined>>

  constructor(path: string, env: Readonly<Record<string, string | undefined>>) {
    this.path = path
    this.#env = env
  }

  async load(): Promise<ParsedChannels> {
    let text: string
    try {
      text = await readFile(this.path, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { channels: [], errors: [] }
      return { channels: [], errors: [`Cannot read ${this.path}: ${(error as Error).message}`] }
    }
    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch (error) {
      return { channels: [], errors: [`${this.path} is not valid JSON: ${(error as Error).message}`] }
    }
    return parseChannelFile(raw, this.#env)
  }
}

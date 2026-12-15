import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { Feature } from './shared/feature.js'

const SERVER_NAME = 'llm-iq-mcp'

/** 组装 MCP 服务：每个功能模块挂上自己的工具和提示词，说明文字合并成一段 instructions。 */
export function createServer(options: { version: string; features: readonly Feature[] }): McpServer {
  const instructions = options.features.map((feature) => feature.instructions).join('\n\n')
  const server = new McpServer({ name: SERVER_NAME, version: options.version }, { instructions })
  for (const feature of options.features) feature.register(server)
  return server
}

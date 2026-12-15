import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'

/**
 * 一个功能模块（指纹检测、以后的智商测试……）对外的样子：
 * 往 MCP 服务上挂自己的工具和提示词，并提供一段给模型看的使用说明。
 */
export interface Feature {
  readonly name: string
  /** 拼进 MCP 初始化时的 instructions，客户端会把它交给模型。 */
  readonly instructions: string
  register(server: McpServer): void
}

/**
 * 日志一律写 stderr：stdio 模式下 stdout 是 MCP 协议通道，写进去会把客户端搞崩。
 * 不要把 API Key 之类的敏感信息传进来。
 */
export function log(message: string, error?: unknown): void {
  if (error === undefined) console.error(`[llm-iq-mcp] ${message}`)
  else console.error(`[llm-iq-mcp] ${message}`, error instanceof Error ? error.message : error)
}

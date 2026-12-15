import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import { log } from './log.js'

export function textResult(text: string): CallToolResult {
  return { content: [{ type: 'text', text }] }
}

/** 预期内的失败（参数不对、会话不存在等）：告诉模型原因，让它自己纠正。 */
export function errorResult(text: string): CallToolResult {
  return { content: [{ type: 'text', text }], isError: true }
}

/** 包住工具处理函数：未预期的异常记日志并转成错误结果，服务进程不退出。 */
export async function runTool(
  name: string,
  handler: () => CallToolResult | Promise<CallToolResult>,
): Promise<CallToolResult> {
  try {
    return await handler()
  } catch (error) {
    log(`tool ${name} failed`, error)
    return errorResult(`${name} failed: ${error instanceof Error ? error.message : String(error)}`)
  }
}

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { errorResult, runTool, textResult } from '../../shared/tool-result.js'
import { formatSubmitResult } from '../presenters/self-test-text.js'
import type { SelfTestService } from '../services/self-test-service.js'

export function registerSubmitTool(server: McpServer, selfTest: SelfTestService): void {
  server.registerTool(
    'fingerprint_submit',
    {
      title: 'Submit fingerprint answer',
      description:
        'Submit the answer to one question of a fingerprint session. `answer` holds only the integers, exactly ' +
        'as written. Questions can be submitted in any order and in parallel. An answer with too few integers ' +
        'is rejected and that question should be answered again. The submission that completes the session ' +
        'returns the result.',
      inputSchema: {
        session_id: z.string().min(1).max(64).describe('Session id from fingerprint_start.'),
        question: z.number().int().min(1).max(3).describe('Question number, 1 to 3.'),
        answer: z
          .string()
          .min(1)
          .max(20_000)
          .describe('The integers, separated by commas, spaces or newlines.'),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    ({ session_id, question, answer }) =>
      runTool('fingerprint_submit', async () => {
        const result = await selfTest.submit({ sessionId: session_id, question, answer })
        const text = formatSubmitResult(result, question)
        const rejected =
          result.kind === 'not_found' ||
          result.outcome.kind === 'invalid_question' ||
          result.outcome.kind === 'too_few_numbers'
        return rejected ? errorResult(text) : textResult(text)
      }),
  )
}

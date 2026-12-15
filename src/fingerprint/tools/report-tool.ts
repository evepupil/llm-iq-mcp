import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { runTool, textResult } from '../../shared/tool-result.js'
import { formatComparison, formatSessionScore } from '../presenters/report-text.js'
import type { SelfTestService } from '../services/self-test-service.js'

export function registerReportTool(server: McpServer, selfTest: SelfTestService): void {
  server.registerTool(
    'fingerprint_report',
    {
      title: 'Fingerprint report',
      description:
        'Show fingerprint results. With one session id: the full ranking. With several (usually one per model ' +
        'tested): a comparison table with one row per session, plus each full ranking.',
      inputSchema: {
        session_ids: z
          .array(z.string().min(1).max(64))
          .min(1)
          .max(12)
          .describe('Session ids from fingerprint_start.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ session_ids }) =>
      runTool('fingerprint_report', async () => {
        const scores = await selfTest.report(session_ids)
        const details = scores.map(formatSessionScore).join('\n\n')
        return textResult(scores.length === 1 ? details : `${formatComparison(scores)}\n\n${details}`)
      }),
  )
}

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { runTool, textResult } from '../../shared/tool-result.js'
import { formatAnalysis } from '../presenters/report-text.js'
import type { ScoreService } from '../services/score-service.js'

export function registerScoreTool(server: McpServer, scoring: ScoreService): void {
  server.registerTool(
    'fingerprint_score',
    {
      title: 'Score existing replies',
      description:
        'Score one to three existing replies to a Dubias number challenge (for example copied from another chat ' +
        'or the Dubias website) without starting a session. Three valid replies give a calibrated confidence.',
      inputSchema: {
        replies: z
          .array(
            z.object({
              text: z.string().min(1).max(20_000).describe('The reply, as written by the model.'),
              expected_count: z
                .number()
                .int()
                .min(1)
                .max(1000)
                .describe('How many integers the challenge asked for.'),
            }),
          )
          .min(1)
          .max(3),
        claimed_model: z
          .string()
          .max(200)
          .optional()
          .describe('Model the replies supposedly came from; the result is checked against it.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ replies, claimed_model }) =>
      runTool('fingerprint_score', async () => {
        const { analysis, claim } = await scoring.score(replies, claimed_model)
        return textResult(formatAnalysis(analysis, claim))
      }),
  )
}

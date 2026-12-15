import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { runTool, textResult } from '../../shared/tool-result.js'
import { formatStarted } from '../presenters/self-test-text.js'
import type { SelfTestService } from '../services/self-test-service.js'

export function registerStartTool(server: McpServer, selfTest: SelfTestService): void {
  server.registerTool(
    'fingerprint_start',
    {
      title: 'Start model fingerprint test',
      description:
        'Start a fingerprint test that identifies which LLM actually answers in this client. ' +
        'Returns 3 questions; each asks for about 300 "random" integers. Every model has a stable bias in such ' +
        'numbers, and the answers are ranked against a reference bank of known models. Answer each question ' +
        'independently (best: one fresh subagent per question, running the model under test), then submit with ' +
        'fingerprint_submit. To test several models, start one session per model.',
      inputSchema: {
        label: z
          .string()
          .max(80)
          .optional()
          .describe('Short name for the model under test, e.g. "sonnet". Shown in reports.'),
        claimed_model: z
          .string()
          .max(200)
          .optional()
          .describe(
            'Model id the client claims to run, e.g. "claude-sonnet-5-5". The result is checked against it.',
          ),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    ({ label, claimed_model }) =>
      runTool('fingerprint_start', () =>
        textResult(formatStarted(selfTest.start({ label, claimedModel: claimed_model }))),
      ),
  )
}

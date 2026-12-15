import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'

/**
 * 斜杠命令：一条命令跑完整个自测流程。
 * MCP 自己开不了子代理，这里把「每题一个子代理、按模型并行、最后出对比表」的流程交代给客户端的主代理。
 */
export function buildFingerprintPrompt(models: string | undefined): string {
  const target = models?.trim() ? models.trim() : 'the model you are running on'
  return [
    'Run a model fingerprint test with the fingerprint_start, fingerprint_submit and fingerprint_report tools.',
    '',
    `Models to test: ${target}.`,
    '',
    'Steps:',
    '1. For each model, call fingerprint_start with label = its short name and claimed_model = the full model id ' +
      'this client uses for it, if you know it.',
    '2. If you can launch subagents and choose their model: for every question of every session, launch one fresh ' +
      'subagent on the model under test, all in parallel. Give each subagent only the question text and the ' +
      'question\'s "Submit" line. Do not add explanations or hints.',
    '   If you cannot launch subagents: answer the questions of your own session yourself, one at a time, ' +
      'submitting after each. Other models cannot be tested this way; say so.',
    '3. When every answer is accepted, call fingerprint_report with all session ids. Show the user the result ' +
      '(the comparison table when several models were tested) and the caveat that it is a ranking among ' +
      'reference models, not proof of identity.',
  ].join('\n')
}

export function registerFingerprintPrompt(server: McpServer): void {
  server.registerPrompt(
    'fingerprint',
    {
      title: 'Fingerprint the current model(s)',
      description:
        'Identify which model actually answers in this client, optionally for several models at once.',
      argsSchema: {
        models: z
          .string()
          .optional()
          .describe('Comma-separated models to test, e.g. "opus,sonnet,haiku". Empty: the current model.'),
      },
    },
    ({ models }) => ({
      messages: [{ role: 'user', content: { type: 'text', text: buildFingerprintPrompt(models) } }],
    }),
  )
}

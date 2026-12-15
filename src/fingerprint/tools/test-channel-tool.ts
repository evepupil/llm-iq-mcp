import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { errorResult, runTool, textResult } from '../../shared/tool-result.js'
import { CHANNEL_APIS } from '../domain/channel.js'
import { formatChannelResult } from '../presenters/channel-text.js'
import type { ChannelTestService } from '../services/channel-test-service.js'

export function registerTestChannelTool(server: McpServer, channels: ChannelTestService): void {
  server.registerTool(
    'fingerprint_test_channel',
    {
      title: 'Fingerprint an API channel',
      description:
        'Run one fingerprint round against an API channel (relay or third-party endpoint): sends 3 number ' +
        'challenges to the model and ranks the replies against the reference bank. Pass `channel` (a name ' +
        'from fingerprint_list_channels) or base_url + api_key + model. Takes 1-2 minutes and about 3k output ' +
        'tokens on that channel. A key passed here stays in the chat history; configured channels avoid that. ' +
        'To test the model answering in this client instead, use fingerprint_start.',
      inputSchema: {
        channel: z.string().max(100).optional().describe('Configured channel name.'),
        base_url: z
          .string()
          .max(500)
          .optional()
          .describe('API base URL, e.g. "https://relay.example.com/v1". Overrides the channel.'),
        api_key: z.string().max(500).optional().describe('API key. Overrides the channel.'),
        model: z
          .string()
          .max(200)
          .optional()
          .describe('Model name to request; also checked against the result. Overrides the channel.'),
        api: z
          .enum(CHANNEL_APIS)
          .optional()
          .describe(
            'Protocol: chat_completions (default, OpenAI compatible), responses, messages (Anthropic) or gemini.',
          ),
        effort: z
          .string()
          .max(20)
          .optional()
          .describe('Reasoning effort to send, e.g. "low". Empty sends none.'),
        timeout_seconds: z
          .number()
          .int()
          .min(10)
          .max(600)
          .optional()
          .describe('Seconds to wait for the first byte of each reply. Default 120.'),
      },
      annotations: { readOnlyHint: false, openWorldHint: true },
    },
    (args, extra) =>
      runTool('fingerprint_test_channel', async () => {
        const progressToken = extra._meta?.progressToken
        const outcome = await channels.test(
          {
            channel: args.channel,
            baseUrl: args.base_url,
            apiKey: args.api_key,
            model: args.model,
            api: args.api,
            effort: args.effort,
            timeoutSeconds: args.timeout_seconds,
          },
          {
            signal: extra.signal,
            onProgress:
              progressToken === undefined
                ? undefined
                : (progress) => {
                    extra
                      .sendNotification({
                        method: 'notifications/progress',
                        params: {
                          progressToken,
                          progress: progress.received,
                          total: progress.total,
                          message: progress.message,
                        },
                      })
                      .catch(() => {})
                  },
          },
        )
        return outcome.kind === 'invalid'
          ? errorResult(outcome.error)
          : textResult(formatChannelResult(outcome))
      }),
  )
}

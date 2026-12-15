import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { runTool, textResult } from '../../shared/tool-result.js'
import { formatChannelList } from '../presenters/channel-text.js'
import type { ChannelTestService } from '../services/channel-test-service.js'

export function registerListChannelsTool(
  server: McpServer,
  channels: ChannelTestService,
  path: string,
): void {
  server.registerTool(
    'fingerprint_list_channels',
    {
      title: 'List configured API channels',
      description:
        'List the API channels configured for fingerprint_test_channel (name, base URL, protocol, models). ' +
        'Keys are never shown. Explains how to configure one when there are none.',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () =>
      runTool('fingerprint_list_channels', async () =>
        textResult(formatChannelList(path, await channels.listChannels())),
      ),
  )
}

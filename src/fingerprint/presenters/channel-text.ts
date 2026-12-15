import { type ParsedChannels, redactSecret } from '../domain/channel.js'
import type { ChannelTestOutcome } from '../services/channel-test-service.js'
import { analysisLines, DISCLAIMER } from './report-text.js'

/** 测渠道相关的文字：检测报告、渠道列表。任何输出都不含 Key。 */

type DoneOutcome = Extract<ChannelTestOutcome, { kind: 'done' }>

function seconds(milliseconds: number | null): string {
  return milliseconds === null ? '-' : `${(milliseconds / 1000).toFixed(1)} s`
}

export function formatChannelResult(outcome: DoneOutcome): string {
  const { channel, result, claim } = outcome
  const where = channel.name === null ? channel.baseUrl : `${channel.name} (${channel.baseUrl})`
  const lines = [`Channel test: ${where}, model ${channel.model}, api ${channel.api}`, '']
  if (result.analysis === null) lines.push(`No ranking: ${result.error ?? 'unknown error'}`)
  else lines.push(...analysisLines(result.analysis, claim))

  lines.push('', 'Requests:')
  result.samples.forEach((sample, index) => {
    const parts = [`#${index + 1} ${sample.state}`, `${sample.count}/${sample.expected_count} integers`]
    parts.push(`first byte ${seconds(sample.first_byte_ms)}`)
    if (sample.response_model !== null) parts.push(`reported model ${sample.response_model}`)
    if (sample.error !== null) parts.push(`error: ${sample.error}`)
    lines.push(parts.join(', '))
  })
  lines.push('', DISCLAIMER)
  // 兜底：万一哪里带出了 Key，也在这里抹掉。
  return redactSecret(lines.join('\n'), channel.apiKey)
}

const EXAMPLE_FILE = JSON.stringify(
  {
    channels: {
      'relay-a': {
        base_url: 'https://relay.example.com/v1',
        api_key: 'env:RELAY_A_KEY',
        api: 'chat_completions',
        models: ['claude-opus-5-5'],
      },
    },
  },
  null,
  2,
)

export function formatChannelList(path: string, parsed: ParsedChannels): string {
  const lines = [`Channel file: ${path}`]
  if (parsed.channels.length === 0) {
    lines.push(
      'No channels configured. Either pass base_url, api_key and model to fingerprint_test_channel, ' +
        'or create the file above, for example:',
      EXAMPLE_FILE,
      '`api_key` may be the key itself or `env:VARIABLE` to read it from an environment variable.',
    )
  } else {
    for (const channel of parsed.channels) {
      const models = channel.models.length > 0 ? `, models: ${channel.models.join(', ')}` : ''
      lines.push(`- ${channel.name}: ${channel.baseUrl} (${channel.api ?? 'chat_completions'})${models}`)
    }
  }
  if (parsed.errors.length > 0) lines.push('', 'Problems:', ...parsed.errors.map((error) => `- ${error}`))
  return lines.join('\n')
}

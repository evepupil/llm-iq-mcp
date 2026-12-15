import { describe, expect, it } from 'vitest'
import {
  type ChannelEntry,
  parseChannelFile,
  redactSecret,
  resolveChannel,
} from '../../src/fingerprint/domain/channel.js'

const RELAY: ChannelEntry = {
  name: 'relay-a',
  baseUrl: 'https://relay.example.com/v1',
  apiKey: 'sk-relay-secret',
  api: 'messages',
  models: ['claude-opus-5-5'],
}
const MULTI: ChannelEntry = { ...RELAY, name: 'multi', api: null, models: ['a-1', 'b-2'] }

describe('resolveChannel', () => {
  it('uses inline parameters with the default protocol', () => {
    const result = resolveChannel({ baseUrl: 'https://x.test/v1', apiKey: 'sk-1', model: 'gpt-6.2-sol' }, [])
    expect(result).toEqual({
      ok: true,
      channel: {
        name: null,
        baseUrl: 'https://x.test/v1',
        apiKey: 'sk-1',
        model: 'gpt-6.2-sol',
        api: 'chat_completions',
        effort: null,
        timeoutSeconds: null,
      },
    })
  })

  it('fills url, key, protocol and the only model from a configured channel, case-insensitively', () => {
    const result = resolveChannel({ channel: 'RELAY-A' }, [RELAY])
    expect(result).toMatchObject({
      ok: true,
      channel: { name: 'relay-a', apiKey: 'sk-relay-secret', model: 'claude-opus-5-5', api: 'messages' },
    })
  })

  it('lets request parameters override the channel', () => {
    const result = resolveChannel(
      { channel: 'relay-a', model: 'claude-haiku-5-5', api: 'chat_completions' },
      [RELAY],
    )
    expect(result).toMatchObject({
      ok: true,
      channel: { model: 'claude-haiku-5-5', api: 'chat_completions' },
    })
  })

  it('asks for a model when the channel lists several', () => {
    const result = resolveChannel({ channel: 'multi' }, [MULTI])
    expect(result).toEqual({ ok: false, error: 'Missing model. Channel "multi" lists: a-1, b-2.' })
  })

  it('names the missing inline parameters', () => {
    expect(resolveChannel({ model: 'x' }, [])).toEqual({ ok: false, error: 'Missing base_url, api_key.' })
  })

  it('lists configured channels when the name is unknown', () => {
    const result = resolveChannel({ channel: 'nope' }, [RELAY, MULTI])
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining('relay-a, multi') })
  })

  it('rejects a base URL that is not http(s)', () => {
    const result = resolveChannel({ baseUrl: 'ftp://x', apiKey: 'k', model: 'm' }, [])
    expect(result).toMatchObject({ ok: false })
  })
})

describe('parseChannelFile', () => {
  it('reads keys from environment variables and skips broken channels', () => {
    const parsed = parseChannelFile(
      {
        channels: {
          good: { base_url: 'https://a.test/v1', api_key: 'env:GOOD_KEY', models: [' m1 ', ''] },
          plain: { base_url: 'https://b.test', api_key: 'sk-plain', api: 'responses' },
          noenv: { base_url: 'https://c.test', api_key: 'env:MISSING_KEY' },
          badurl: { base_url: 'not a url', api_key: 'k' },
        },
      },
      { GOOD_KEY: 'sk-from-env' },
    )
    expect(parsed.channels).toEqual([
      { name: 'good', baseUrl: 'https://a.test/v1', apiKey: 'sk-from-env', api: null, models: ['m1'] },
      { name: 'plain', baseUrl: 'https://b.test', apiKey: 'sk-plain', api: 'responses', models: [] },
    ])
    expect(parsed.errors).toHaveLength(2)
    expect(parsed.errors.join(' ')).toContain('MISSING_KEY')
  })

  it('reports a file with the wrong shape', () => {
    const parsed = parseChannelFile({ channels: { x: { base_url: 1 } } }, {})
    expect(parsed.channels).toEqual([])
    expect(parsed.errors[0]).toMatch(/^Invalid channel file/)
  })
})

describe('redactSecret', () => {
  it('replaces every occurrence of the key', () => {
    expect(redactSecret('key sk-abcdef in url ?k=sk-abcdef', 'sk-abcdef')).toBe('key *** in url ?k=***')
  })

  it('leaves text alone for very short secrets', () => {
    expect(redactSecret('a b c', 'a')).toBe('a b c')
  })
})

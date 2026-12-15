import { randomUUID } from 'node:crypto'
import { generateChallenges, parseNumbers } from 'lmfpd-sdk'
import type { Feature } from '../shared/feature.js'
import type { SelfTestSession } from './domain/self-test-session.js'
import { registerFingerprintPrompt } from './prompts/fingerprint-prompt.js'
import type { ChannelConfigSource } from './services/channel-config-source.js'
import { ChannelTestService } from './services/channel-test-service.js'
import type { ChannelDetector, DetectorProvider } from './services/detector-provider.js'
import { ScoreService } from './services/score-service.js'
import { SelfTestService } from './services/self-test-service.js'
import { SessionStore } from './services/session-store.js'
import { registerListChannelsTool } from './tools/list-channels-tool.js'
import { registerReportTool } from './tools/report-tool.js'
import { registerScoreTool } from './tools/score-tool.js'
import { registerStartTool } from './tools/start-tool.js'
import { registerSubmitTool } from './tools/submit-tool.js'
import { registerTestChannelTool } from './tools/test-channel-tool.js'

const SESSION_TTL_MS = 6 * 60 * 60 * 1000
const MAX_SESSIONS = 200

const INSTRUCTIONS = [
  'Fingerprint tools identify which LLM actually produced some text (Dubias method: a model writes about 300 ' +
    '"random" integers; its bias is stable and is ranked against a reference bank of known models).',
  '- Test the model(s) of this client: fingerprint_start, answer each question independently (best: one fresh ' +
    'subagent per question, on the model under test), fingerprint_submit, then fingerprint_report. ' +
    'The "fingerprint" prompt walks through this.',
  '- Test an API channel (relay or third-party endpoint) directly: fingerprint_test_channel; configured ' +
    'channels: fingerprint_list_channels.',
  '- Score replies obtained elsewhere: fingerprint_score.',
].join('\n')

/** 组装指纹检测模块：会话存储、用例、工具、提示词。 */
export function createFingerprintFeature(options: {
  detector: DetectorProvider<ChannelDetector>
  channels: ChannelConfigSource
}): Feature {
  const now = () => Date.now()
  const selfTest = new SelfTestService({
    store: new SessionStore<SelfTestSession>({ ttlMs: SESSION_TTL_MS, maxSize: MAX_SESSIONS, now }),
    detector: options.detector,
    generateChallenges,
    parseNumbers,
    newId: () => `fp-${randomUUID().slice(0, 8)}`,
    now,
  })
  const scoring = new ScoreService(options.detector)
  const channelTest = new ChannelTestService({
    detector: options.detector,
    loadChannels: () => options.channels.load(),
    now,
  })

  return {
    name: 'fingerprint',
    instructions: INSTRUCTIONS,
    register(server) {
      registerStartTool(server, selfTest)
      registerSubmitTool(server, selfTest)
      registerReportTool(server, selfTest)
      registerScoreTool(server, scoring)
      registerTestChannelTool(server, channelTest)
      registerListChannelsTool(server, channelTest, options.channels.path)
      registerFingerprintPrompt(server)
    },
  }
}

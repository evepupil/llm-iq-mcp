#!/usr/bin/env node
/**
 * 可执行入口（npx llm-iq-mcp）：打开代理、读配置、后台预热参考数据、通过 stdio 提供 MCP 服务。
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { loadDetector } from 'lmfpd-sdk'
import { enableEnvProxy } from './config/proxy.js'
import { readRuntimeConfig, toLoadOptions } from './config/runtime-config.js'
import { createFingerprintFeature } from './fingerprint/index.js'
import { ChannelConfigSource } from './fingerprint/services/channel-config-source.js'
import { DetectorProvider } from './fingerprint/services/detector-provider.js'
import { createServer } from './server.js'
import { log } from './shared/log.js'
import { packageVersion } from './shared/version.js'

async function main(): Promise<void> {
  enableEnvProxy(process.env, log)
  const config = readRuntimeConfig(process.env)

  const detector = new DetectorProvider(() => loadDetector(toLoadOptions(config)))
  // 出题不需要参考数据；提前在后台加载，等答案交齐时多半已经就绪。
  detector.preload((error) => log('reference data preload failed, will retry on first use', error))

  const server = createServer({
    version: packageVersion(),
    features: [
      createFingerprintFeature({
        detector,
        channels: new ChannelConfigSource(config.channelsFile, process.env),
      }),
    ],
  })
  await server.connect(new StdioServerTransport())
  // 客户端关掉 stdin 就退出，避免后台的缓存刷新让进程挂着。
  process.stdin.on('close', () => process.exit(0))
}

main().catch((error: unknown) => {
  log('fatal error', error)
  process.exit(1)
})

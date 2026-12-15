import http from 'node:http'

const PROXY_VARIABLES = ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy']

/**
 * Node 的 fetch 默认不走 HTTPS_PROXY。检测到代理变量时，用 http.setGlobalProxyFromEnv()（Node 24 起有）
 * 在运行时打开；老版本 Node 没有这个函数，只能提示用户在 MCP 配置里加 NODE_USE_ENV_PROXY=1。
 */
export function enableEnvProxy(env: NodeJS.ProcessEnv, warn: (message: string) => void): void {
  if (!PROXY_VARIABLES.some((name) => env[name])) return
  if (env.NODE_USE_ENV_PROXY === '1') return
  const setGlobalProxyFromEnv = (http as { setGlobalProxyFromEnv?: () => void }).setGlobalProxyFromEnv
  if (typeof setGlobalProxyFromEnv === 'function') {
    setGlobalProxyFromEnv.call(http)
    return
  }
  warn(
    'A proxy variable is set but this Node.js cannot apply it at runtime; add NODE_USE_ENV_PROXY=1 to the server env.',
  )
}

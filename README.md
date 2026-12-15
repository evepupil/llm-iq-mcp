# llm-iq-mcp

在 AI 会话里直接测「正在回答你的到底是哪个模型」。

基于 [Dubias](https://github.com/Ikaleio/dubias) 的模型指纹检测：让模型凭第一反应写约 300 个 1–355 的整数，写 3 次。每个模型写「随机数」的偏好很稳定，和参考库（80 多个常见模型）比一比，就能排出最像的模型。适合检查中转站有没有拿便宜模型冒充。

## 接入

需要 Node.js ≥ 22。

**Claude Code**

```sh
claude mcp add llm-iq -- npx -y llm-iq-mcp
```

**其他客户端**（Codex、Cursor、Cherry Studio 等，按各自的 MCP 配置格式填写）

```json
{
  "mcpServers": {
    "llm-iq": { "command": "npx", "args": ["-y", "llm-iq-mcp"] }
  }
}
```

第一次使用会下载约 3.6 MB 参考数据并缓存，之后秒开。需要代理时设置 `HTTPS_PROXY` 即可。

## 用法

**测当前模型**：直接说「测一下你是什么模型」，或使用斜杠命令（Claude Code 里是 `/mcp__llm-iq__fingerprint`）。

**一次测多个模型**：斜杠命令带参数，例如 `opus,sonnet,haiku`。能开子代理的客户端会为每道题开一个指定模型的全新子代理，最后给出对比表：

| Label | Top match | Confidence | Verdict |
|---|---|---|---|
| sonnet | claude-sonnet-5.5 | 99.7% | matches claim |
| haiku | claude-haiku-5.5 | 100.0% | matches claim |

**测某个 API 渠道**：直接说「测一下 https://relay.example.com/v1 的 claude-opus-5-5，key 是 sk-xxx」，MCP 会自己发 3 个请求并打分，约 1–2 分钟。这样给的 Key 会留在对话记录里；不想这样就写进配置文件 `~/.llm-iq-mcp/channels.json`，然后说「测一下渠道 relay-a」：

```json
{
  "channels": {
    "relay-a": {
      "base_url": "https://relay.example.com/v1",
      "api_key": "env:RELAY_A_KEY",
      "api": "chat_completions",
      "models": ["claude-opus-5-5"]
    }
  }
}
```

`api_key` 可以直接写 Key，也可以写 `env:变量名` 从环境变量读。`api` 可选 `chat_completions`（默认）、`responses`、`messages`（Anthropic 协议）、`gemini`。

**给现成回答打分**：把别处拿到的回答（和题目要求的个数）贴进来，让它调用 `fingerprint_score`。

## 工具

| 工具 | 作用 |
|---|---|
| `fingerprint_start` | 开始测试，返回 3 道题 |
| `fingerprint_submit` | 提交一道题的答案，收齐后返回结果 |
| `fingerprint_report` | 查看一个或多个会话的结果 |
| `fingerprint_score` | 直接给 1–3 段回答打分 |
| `fingerprint_test_channel` | 请求某个 API 渠道跑一轮检测 |
| `fingerprint_list_channels` | 列出配置文件里的渠道（不显示 Key） |

## 结果怎么看

- 结果是**参考库内的排名**，不是身份证明。库里没有的模型也会得到一个「最像」的结果。
- 3 条回答都有效时才有置信度。
- 用子代理作答（上下文干净）比在长对话里就地作答更准。
- 需要多轮检测、失败重试、分词器探测等深度检测，请用 Dubias 官方命令行 `npx lmfpd`。

## 环境变量

| 变量 | 作用 |
|---|---|
| `LLM_IQ_DATA_SOURCE` | 参考数据来源：本地目录，或逗号分隔的 URL |
| `LLM_IQ_CACHE` | 参考数据缓存文件路径 |
| `LLM_IQ_CHANNELS` | 渠道配置文件路径，默认 `~/.llm-iq-mcp/channels.json` |
| `HTTPS_PROXY` | 代理 |

## 开发

```sh
npm install
npm run check   # Biome + 类型检查 + 单测
npm run build
```

设计文档在 [`docs/`](./docs/)。

## 致谢与许可

指纹检测算法和参考数据来自 [Ikaleio/dubias](https://github.com/Ikaleio/dubias)（MIT），通过官方 SDK [`lmfpd-sdk`](https://www.npmjs.com/package/lmfpd-sdk) 使用。本项目以 MIT 许可发布。

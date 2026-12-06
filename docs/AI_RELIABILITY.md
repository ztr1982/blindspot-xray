# AI 接口传输与容错规范

全部 AI 生成调用均收口至统一传输层与字符串感知 JSON 解析器，在不放宽知乎来源逐字核验与日预算红线的前提下，避免可恢复的瞬态网络、流式封帧或格式抖动直接跌入本地兜底。

## 1. 统一底层模块

| 模块 | 职责 | 核心保护边界 |
| --- | --- | --- |
| `lib/llm-json.ts` | 字符串感知的 `repairJsonText` 与 `parseModelJson` | 仅在 JSON 字符串外剥离注释（`//`、`/* */`）和尾随逗号；绝不修改字符串内知乎引文或 `{}`/`",}` 字符；拒绝未闭合评论与被截断 JSON |
| `lib/llm-transport.ts` | 统一 OpenAI-compatible HTTP/SSE 传输（`createModelRun`、`streamModelText`、`completeModelText`、`completeModelJson`） | 每阶段共享单一 `ModelRun`（最多 2 次真实请求，每次均经过 `consumeModelBudget()`）；保留 `400/401/402/403/404/422` 与 `ServerPolicyError` 不重试；`408/425/429/5xx`/空响应有限恢复；已发送部分内容的流式输出绝不重放；已收到响应头后的正文超时（`AbortError`/`TimeoutError`）不再消耗第二次付费请求；兼容无 `text/event-stream` 响应头、跨 chunk 截断、EOF 尾帧、`[DONE]` 未断开连接、空 `delta` 配 `message.content` 以及普通 JSON 响应；识别 `finish_reason="length"` 截断诊断 |
| `lib/llm-request-options.ts` | 安全请求参数附加（`structuredModelOptions`） | 仅针对官方 `https://api.deepseek.com`（含 `/v1` 与 `/chat/completions` 规范路径）的已知模型禁用多余思考模式；未知供应商/未知模型零额外参数 |
| `lib/llm-deadlines.ts` | 前后端协调超时常量（`AI_DEADLINES`） | 确保浏览器超时大于等于服务端总阶段窗口 + 收尾余量 |

## 2. 各接口预算、最大尝试与降级语义

> 同源单轮最多真实调用次数均封顶为 `maxAttempts = 2`（同一阶段内网络恢复与 JSON 校验共用该次数上限，绝不 `2×2` 翻倍）；并发支线（如决策推演主路与对侧支线）各自持有独立的 `ModelRun` 实例，不跨并发共享可变状态。

| 接口 / 模块 | 阶段总预算（服务端 / 客户端） | 最大尝试 | 失败与防负缓存规则 |
| --- | --- | --- | --- |
| 问题意图与改写 (`lib/xray-question-intent.ts`) | `intentServer = 22s` | 2（网络+结构共享） | 缺配置 / `ServerPolicyError` 显式报错；暂态失败后退回 `{ kind: "decision" }` 不阻塞主分析，且**绝不写入 30 分钟共享缓存与本地缓存** |
| 建议筛选实时分析 (`lib/xray-live.ts`) | 继承请求 `deadline`（单次上限 `120s`，`firstAttemptShare: 1`） | 主抽取按剩余 `deadline`（流前失败自动恢复1次 + 语义重判最多1轮）；立场重判 45s / 2 次 | 正文读取超时直接以 `MODEL_UNAVAILABLE` (503) 终止，不触发二次付费；不打印响应正文尾部 |
| 站外实证对照 (`lib/xray-fact-bench.ts` + `components/xray/XRaySandbox.tsx`) | `factBenchServer = 45s`（路由 `maxDuration = 60`） | 2 | 0 条站外来源继续 0 LLM 短路；暂态模型失败降为 `sources_only` 时**禁止写入共享缓存与浏览器双层缓存**；`ServerPolicyError` 显式上抛 |
| 看山条件助手 (`app/api/xray/estimate-condition/route.ts`) | `conditionServer = 24s`（路由 `maxDuration = 30`） | 2 | 保留多轮 `history`、防引导猜档与 `16 KiB` 请求上限；`ServerPolicyError` 返回对应 429/503 |
| 决策推演开场盘点 (`lib/pre-mortem-live.ts` + `components/pre-mortem/pre-mortem-live.ts`) | `checkupServer = 30s` / `checkupClient = 40s` | 2（网络+核心题损坏共享） | 核心 Q1/Q2 损坏先在同 `ModelRun` 做 1 次修复；仍被本地替换时如实标 `origin: "local"`，绝不伪装 `"model"` |
| 决策推演实时脚本与续演 (`lib/decision-journey-live.ts` + `components/pre-mortem/DecisionJourney.tsx`) | 预取总上限 `35s`；自定义 `customMoveServer = 18s`；下一站 `liveStepServer = 20s` / `liveStepClient = 30s` | 主/对侧支线、自定义、下一站各独立 `ModelRun` 最多 2 次 | 完整流但 `0` 站合格时触发同 `run` 定向修复；已接受站点绝不重复拼接或跨会话串扰；不编造引文 |
| 收藏文章摘要与 Prism 分析 (`lib/analyzer.ts`) | schema `30s` / fixture & cards `60s` | 2（按阶段共享 `ModelRun`） | 保留所有逐字来源核验，不取消公共 `pending` 任务 |
| 三条兼容接口 (`conclusion` / `analyze-situation` / `supplement-analysis`) | `30s` / `40s` / `35s`（`maxDuration = 60`） | 2（网络+校验共享） | **`ServerPolicyError` 显式返回策略错误，不再被吞成 `200` 兜底**；真正在重试耗尽后走本地兜底时附 `X-AI-Fallback-Reason` 诊断头并保原 JSON 结构 |

> 注：普通知乎搜索、`collectJourneySources`、OAuth 与 `/api/personal-context` 保存不属于大模型生成路径，不接入或增加冗余模型请求。

## 3. 可选备用模型环境变量（运行时只读）

系统仅在维护者显式设置以下可选运行时环境变量时，才在同 `ModelRun` 的**第 2 次尝试（`attempts > 0`）**切换到备用模型（默认不修改 `.env*`）：

- `LLM_FALLBACK_MODEL`：备用模型名（未配置或为空时第 2 次尝试继续使用主配置）。
- `LLM_FALLBACK_BASE_URL`：可选备用接口基地址；省略时复用 `LLM_BASE_URL`。
- `LLM_FALLBACK_API_KEY`：备用密钥。**跨 Origin 安全铁律**：若 `LLM_FALLBACK_BASE_URL` 与主服务 Origin 不同且未提供独立的 `LLM_FALLBACK_API_KEY`，系统**绝不把主 `LLM_API_KEY` 转发到第三方 Origin**，将安全回落使用主服务配置。

## 4. 必须立即停止的失败场景

- 遇到 **`LLM_NOT_CONFIGURED` / `MODEL_CONFIGURATION`**：缺少或非法供应商地址，不重试并报错（`fact-bench` 维持无密钥只展示权威摘要的既有契约）。
- 遇到 **HTTP `400 / 401 / 402 / 403 / 404 / 422` 或 `MODEL_CONTENT_FILTER`**：鉴权、欠费、参数或内容拦截立即停止，不重复扣费。
- 遇到 **`ServerPolicyError`（`DAILY_LIMIT` / `MODEL_DAILY_LIMIT` / `SHARED_STORE_UNAVAILABLE`）**：属于应用配额或共享 Redis 故障，**严禁退回内存计数或伪装成功兜底**。
- 遇到 **客户端主动中止（`MODEL_ABORTED`）或总截止已耗尽**：立即停手退出，不再消耗上游配额。

## 5. 线下与真机验收方法

- 离线合成回归：`node scripts/verify-ai-reliability.cjs`（已纳入 `node scripts/verify-project.cjs`，覆盖上述传输、SSE、预算、备用 Origin 隔离、负缓存与各接口行为，全走模拟替身，**禁止默认访问真实付费上游**）。
- 如需线上/本地真实联调验证（仅在维护者手动执行并监控额度下进行），应分别核对生产环境变量是否齐全（含 Redis REST 双键、有效模型名、云端路由 `maxDuration` 与日限配置），并通过最小非隐私测试题确认日志中 `[ai-recovery]` 仅含 `{ operation, attempt, code }`，无任何密钥、URL、提示词或用户内容泄露。详见 [测试与验收](TESTING.md) 与 [部署说明](DEPLOYMENT.md)。

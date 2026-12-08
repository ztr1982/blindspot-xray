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
| 建议筛选实时分析 (`lib/xray-live.ts`) | 继承请求 `deadline`（单次上限 `120s`，`firstAttemptShare: 1`） | 主抽取按剩余 `deadline`（流前失败有限恢复 + 结构修复最多1轮）；有可用结果即返回，不为数量或立场比例重跑 | 正文读取超时直接以 `MODEL_UNAVAILABLE` (503) 终止，不触发二次付费；不打印响应正文尾部 |
| 站外实证对照 (`lib/xray-fact-bench.ts` + `components/xray/XRaySandbox.tsx`) | `factBenchServer = 45s`（路由 `maxDuration = 60`） | 2 | 0 条站外来源继续 0 LLM 短路；暂态模型失败降为 `sources_only` 时**禁止写入共享缓存与浏览器双层缓存**；`ServerPolicyError` 显式上抛 |
| 看山条件助手 (`app/api/xray/estimate-condition/route.ts`) | `conditionServer = 24s`（路由 `maxDuration = 30`） | 2 | 保留多轮 `history`、防引导猜档与 `16 KiB` 请求上限；`ServerPolicyError` 返回对应 429/503 |
| 决策推演开场盘点 (`lib/pre-mortem-live.ts` + `components/pre-mortem/pre-mortem-live.ts`) | `checkupServer = 30s` / `checkupClient = 40s` | 2（网络+核心题损坏共享） | 核心 Q1/Q2 损坏先在同 `ModelRun` 做 1 次修复；仍被本地替换时如实标 `origin: "local"`，绝不伪装 `"model"` |
| 决策推演实时脚本与续演 (`lib/decision-journey-live.ts` + `components/pre-mortem/DecisionJourney.tsx`) | 预取总上限 `35s`；自定义 `customMoveServer = 18s`；下一站 `liveStepServer = 20s` / `liveStepClient = 30s` | 主/对侧支线、自定义、下一站各独立 `ModelRun` 最多 2 次 | 完整流但 `0` 站合格时触发同 `run` 定向修复；已接受站点绝不重复拼接或跨会话串扰；不编造引文 |
| Prism 分析 (`lib/analyzer.ts`) | schema `30s` / fixture & cards `60s` | 2（按阶段共享 `ModelRun`） | 保留所有逐字来源核验，不取消公共 `pending` 任务 |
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

## 6. 实时内容优先（2026-12-06）

用户要求实时内容尽量充分，不再把材料丰富度当作成功门槛：

| 入口 | 宽容策略 | 保留边界 |
| --- | --- | --- |
| 建议筛选 | 1 个独立来源、1 个真实绑定条件即可生成；坏条件局部移除并保留原始索引映射；数量及立场覆盖只作提示，不再重跑丢弃可用结果 | 引文仍须逐字命中实际摘要，来源去重，作者/赞数仅取接口；不把无条件内容判成契合 |
| 建议筛选无摘要/无法提取条件 | 新增 `AIExploration` 独立结果通道，保留已检索摘要供阅读，可重检或继续决策推演 | `nodes/sliders` 为空，不伪造棋盘、出处或条件；不写入长效共享缓存 |
| Prism 兼容入口 | 有 1 条摘要就可分析；任意 1 个有效卡片结果/定制维度即可保留；0 摘要用探索面板 | 未分析摘要保留且不添加适用标签；无来源不生成引用卡 |
| 决策推演 | 1 站即允许首发/完成，取消强制补第二站；0/1 个有出处行为自然转只读；来源不足不强造相反选项 | 真实选项仍须来源核验，单站不冒充完整多站 |
| 推演零材料/无有效站 | 在当前截止时间内生成最多 4 个 AI 思考站；仍使用既有阅读、确认、收尾流程 | 每站明示非知乎摘要，`evidence=[]`、`observedBehavior=null`，不参与有出处的决策评分，无假来源目录/结局 |
| 兼容里程碑入口零材料 | 模型先生成按题思考问题，展示 AI 标签；不直接套固定月份模板 | 无证言就是 `null`，不伪造时间或证据，不长期缓存检索失败 |
| 自由处境/综合建议/补充分析 | 保留至少 1 个有效处境判别；短但有用的建议不因理想字数失败（上限仍保留）；未生成的条目标待核对 | 不改动用户事实和来源；异常数据、鉴权、日预算与共享存储保护继续生效 |

`lib/ai-exploration.ts` 通过统一模型传输层生成情境问题和核对步骤（22s 窗口，最多 2 次尝试）。仅在模型不可用或剩余窗口不足时使用 `origin: "guided"` 的思考清单，界面明确区分；`origin: "model"` 才表示实际模型结果。探索不生成外部事实、引用元信息或建议契合评分，正常有来源的棋盘与旗舰逐字材料不受此通道替换。

新增 `verify-generous-generation.cjs` 纳入总验收，覆盖材料稀疏、结构局部损坏、流式最终事件兼容、无来源阅读完成与不评分、防负缓存及预算保护。

## 7. 正常输入优先与降低兜底频率（2026-12-06）

- **不实施50字硬拒绝**：主页继续保留原有2–200字范围，推演入口保留原有80字空间。正常长描述、代码片段和提示词安全讨论不增加关键词拦截或额外模型安全分类。
- `llm-output-policy.ts` 在共享传输层统一补充静态 system 数据边界；用户文本不改写、不升格角色、不增加网络调用。它是提示层约束，不能宣称能彻底防止所有模型被带偏。
- 生成文案里的不合适用语改为本地替换，不因单词命中删除整段或重跑模型。该处理仅用于生成文案，绝不修改用户输入、真实摘要或引文。
- 观点标题与摘要缺乏明显联系时，仅改用已核验的摘要短句，保留卡片与有效条件，不新增整包拒绝门槛；这是一项轻量局部恢复，非完整语义证明。
- 探索接受summary/answer/content/text、问题数组和常见别名、纯文本；流式断开前的可读内容，以及截断JSON中已完整的字符串/问题列表均可本地恢复。保留内容时 `origin=model`，可附 `recovery=text/partial-json`；没有可读内容才有限重试或固定清单。
- 剩余时间不足300ms才直接返回 `DEADLINE_EXHAUSTED` 清单，取消原不足1200ms直接兜底；实际网络仍受原总截止保护。探索启用流式传输，避免已经返回的内容因断流全部丢失。
- 固定清单携带脱敏 `fallbackReason`，例如 `MODEL_HTTP_401`、`MODEL_TIMEOUT`、`MODEL_OUTPUT_INVALID`、`DEADLINE_EXHAUSTED`；页面区分服务认证、等待耗尽和无可读回答。检索空、检索异常、检索限流、无法提取条件使用独立 `explorationReason`，不再全部冒充材料为空。
- 主分析已返回可读回答时可直接复用为探索内容，不再必须再跑一轮结构生成和第三次探索调用。HTTP鉴权等真实故障仍明确提示原因；配额、共享存储与主动中止不伪装成成功。
- “AI”“C++”“怎么选”等短主题保留原问题进入后续探索，不再强塞“考研还是工作”；意图共享与本机缓存版本已更新。
- 45秒冷却只记录成功生成有来源结果的主动刷新；失败或无来源探索不占刷新冷却，便于恢复后立即重试。日配额和请求限流仍有效。
- 自定义行动与续演只用当前题服务端目录；已知旗舰只取本旗舰实际使用的来源。没有当前题来源时续演返回null，不去借其他领域材料；需要来源的自定义行动请求保留明确的资料不可核验错误，正常无来源AI只读站仍可完成。

新增 `verify-normal-input.cjs` 与原回归共同组成24项离线总验收。该回归验证普通输入和实际模型内容的保留，不把“未见固定兜底”当作现实故障率或注入抵抗率的证明。


## 决策推演：自由输入与按题修复

- 自由输入（包括完全相同的示例标题、短问题、从记忆导入的处境）统一先生成实时题包；只有显式示例卡入口运行固定旗舰。恢复历史快照保留原记录，不清除用户记忆。
- `checkup-topics.ts` 是客户端和服务端共同使用的纯规则解析器：分离当前行动与背景，返回明确/歧义/未匹配及相关条件提示。规则不执行用户指令，不修改传给模型的原题。混合领域保留备选路线，不强制选第一类。
- `buildLiveCheckupFallback` 是新实时会话的唯一修复/兜底构建入口。模型损坏、服务端不可用与浏览器断网使用相同内容；自由输入不借用旗舰身份。现有八个细分场景补充八类：复读、择校、读博、培训课程、首次就业、独居合租、生育计划、家庭照护。
- 未覆盖话题仍可继续，先核对原题的要求信息与现实条件，不固定询问时间资金。选项的极性不构成收入、家庭支持或医疗结论；只有用户实际选择或自述才进入个人情境。
- `topicHints` 只在原有模型 user 数据中提供相关询问轴，不是个人事实，不增加分类请求或语义拒绝。原有 JSON 提取修复、最多两次尝试、服务端三十秒/客户端四十秒、共享预算及 `origin/repaired/notes` 保持。
- 回归覆盖歧义词、背景不抢题、场景表达变体、多路比较、双语内容、服务器/浏览器修复一致性与正常模型一次保留；全套入口仍为 `node scripts/verify-project.cjs`。

实时档初始模拟筹码使用中性起点，不从新问答的 low/mid/high 推断现金、窗口或精力；极性仅保留为对应回答的伏笔。固定旗舰仍使用其人工题目与资源映射。后续行动产生的模拟筹码变化沿用现有机制。

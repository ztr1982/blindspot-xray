# 代码结构与数据流

本项目使用 Next.js App Router、React、TypeScript 与 Tailwind。页面与 API 在同一应用部署；真实资料访问和模型调用只在服务端进行。产品由“建议筛选”和“决策推演”组成，两者通过用户确实记录过的条件与本机档案联动。

## 模块边界

| 目录 / 文件 | 职责与阅读入口 |
| --- | --- |
| `app/page.tsx`、`app/xray/` | 首页、预置题和实时检索路由 |
| `components/xray/LiveXRaySandbox.tsx` | 实时请求、流式进度与失败恢复 |
| `components/xray/XRaySandbox.tsx` | 条件、材料、档案与实证面板的交互编排 |
| `components/xray/xray-engine.ts` | 纯前端确定性条件匹配与覆盖统计 |
| `components/xray/ForceFieldBoard.tsx`、`NodeDetailDrawer.tsx` | 分流呈现、观点摘要与出处 |
| `components/xray/xray-data-identity.ts`、`xray-archive-store.ts` | 来源去重、内容指纹与版本化本机档案 |
| `components/xray/xray-flagship-mock.ts`、`presets/` | 已整理的真实来源预置题；文件名中的 mock 不表示可以编造引文 |
| `app/pre-mortem/`、`components/pre-mortem/PreMortemLab.tsx` | 推演入口及开场、路线、推演、总结的状态编排 |
| `checkup-input-fit.ts`、`input-fit-client.ts`、`lib/checkup-input-fit.ts` | 新输入的适配提示、取消与短时限模型判断 |
| `checkup-schema.ts`、`checkup-classify.ts`、`checkup-topics.ts`、`checkup-content.ts` | 开场契约、统一题型分流与预置问答 |
| `journey-schema.ts`、`journey-engine.ts`、`journey-content.ts` | 推演契约、状态转换、预置剧本与来源目录 |
| `DecisionCheckup.tsx`、`DecisionJourney.tsx`、`JourneySummary.tsx` | 问答、逐站互动、总结与报告 |
| `components/pre-mortem/rehearsal-bridge.ts`、`components/personal-context-client.ts` | 筛选与推演的可追溯条件传递、客户端同步队列；不从情绪极性猜测个人条件 |
| `lib/` | 官方接口适配、统一模型传输与 JSON 容错（`llm-*`）、个人情境状态与存储（`personal-context-*`）、来源校验、共享存储与安全策略 |
| `app/api/` | 请求边界、流式协议、个人情境快照接口（`personal-context`）、限流及服务端流程入口 |
| `components/i18n.tsx`、`app/globals.css` | 语言与全局样式；各模块 CSS 管理本地布局 |
| `public/`、`data/fixtures/` | 本地资源、字体授权与可复现数据 |
| `scripts/`、`.github/workflows/` | 离线回归与 CI，不是应用运行入口 |

表中无目录前缀的推演文件均位于 `components/pre-mortem/`。旧 `app/prism/`、`components/PrismExplorer.tsx` 及对应 API 仍支持原有问题分析页面。

## 建议筛选

```mermaid
flowchart LR
  Q[问题或知乎链接] --> R[题型识别与可选改写]
  R --> S[官方接口取得摘要]
  S --> V[来源去重与元数据拼接]
  V --> M[模型抽取观点和条件]
  M --> C[结构与逐字引文校验]
  C --> UI[前端沙盘]
  U[用户调整处境] --> E[纯函数条件匹配]
  UI --> E
  E --> D[已符合 / 待核对 / 不符及原因]
```

主要 API 为 `app/api/xray/analyze/route.ts`；检索组装在 `lib/xray-sources.ts`，文本提取与结果校验在 `lib/xray-live.ts`，进度协议在 `lib/xray-stream.ts`。预置题直接读取本地已整理资料，不调用付费服务。

实时沙盘要求至少 6 个独立来源。一个回答可按不同处境拆成多个观点块，但不能增加独立来源计数；未填写的条件保持待核对。来源不足时呈现真实材料与降级说明，不补造卡片。档案恢复需检查条件定义与内容指纹，避免旧数值映射到新的条件。

站外实证由 `app/api/xray/fact-bench/route.ts` 独立触发，核心逻辑在 `lib/xray-fact-bench.ts`，不阻塞主沙盘。使用官方 `global_search`，排除知乎域名，并校验来源 URL 和摘要引文；没有资料时不调用模型，模型不可用时仅展示已有资料。资料等级和高赞是选源信号，不构成结论保证。

## 决策推演

```mermaid
flowchart LR
  I[预置题 / 自定义决定] --> Q[开场问题与处境]
  Q --> B[用户选择路线]
  B --> J[逐站推演与应对]
  J --> T[总结 / 个人报告]
  T --> A[本机档案]
  T --> X[带已确认条件进入建议筛选]
```

预置场景使用本地剧本、规则和来源目录；实时流程通过 `/api/xray/pre-mortem` 获取开场与推演材料。该路由按 `mode` 分发：`input_fit`、`classify`、`questions`、`journey_warm`、`journey`、`journey_step`、`journey_custom_eval`，并保留兼容的 `plan`、`ask` 模式。当前 `usePreMortemLive` 客户端只负责 `questions` 与取消操作；旧模式仍由服务端提供兼容。

新输入在离场前执行 `input_fit` 适配判断：服务端最多 2.5 秒、浏览器最多 3 秒；建议类给出转往建议筛选或继续推演的选择，短主题允许补充或直接继续，错误与未知结果放行。它不检索来源、不生成正式问题，也不替代 `checkup-classify.ts` 与 `checkup-topics.ts` 的题型解析。详见 [测试与验收](TESTING.md)。

`lib/pre-mortem-live.ts` 处理开场等请求，`lib/decision-journey-sources.ts` 组织真实来源，`lib/decision-journey-live.ts` 处理实时推演和自定义应对。前端由 `useJourneyPrefetch.ts` 预取并由契约与引擎约束可执行状态。来源摘要与生成的情境推演分离；生成内容不能视作答主发言或真实事件记录。材料不足、解析失败与上游不可用均需明确降级，不能用预置题冒充当前问题的实时结果。

## 上游、存储和安全

- `lib/zhihu.ts` 封装官方 HTTP / 本地 CLI。`zhihu_search` 是最多 10 条的混排摘要检索；`question_answers` 可补同题摘要，但作者与赞数需要按链接拼接，无法匹配则留空。
- 模型通道通过 `lib/llm-transport.ts`、`lib/llm-json.ts`、`lib/llm-deadlines.ts` 与 `lib/llm-request-options.ts` 按普通文本/SSE 响应处理，统一执行有限重试、字符串感知修复、预算核减与结构校验；不假定存在 JSON Mode，详见 [AI 接口传输与容错规范](AI_RELIABILITY.md)。
- 个人情境与看山多轮估算通过 `app/api/personal-context/route.ts`、`lib/personal-context-*`、`lib/checkup-fact-mapping.ts` 与 `lib/kanshan-conversation.ts` 维护按匿名会话隔离的加密记录与不可变快照，详见 [个人情境与推演联动](PERSONAL_CONTEXT.md)。
- `lib/prism-store.ts` 管理共享缓存、会话、锁与计数；`lib/api-guard.ts`、`lib/xray-server-policy.ts`、`lib/cloud-runtime.ts` 约束来源、预算与运行环境。生产缺少可写共享存储时停止新的付费请求。
- `middleware.ts` 与 `lib/security-headers.ts` 设置 CSP 等响应头。字体、主题初始化脚本和图片来自本地资源，`public/theme-init.js` 属于运行依赖。
- OAuth 令牌只保存在服务端会话；浏览器档案保留本机交互状态，不存服务凭证。两种存储的用途不同。

配置与部署限制见 [部署说明](DEPLOYMENT.md)，可验证的工程边界见 [测试说明](TESTING.md)。

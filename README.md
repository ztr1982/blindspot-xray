# 观点棱镜 · Viewpoint Prism

> 破盲 X-Ray：把“别人怎么选”拆成“哪些条件与你有关”，再推演一个决定可能遇到的风险。

知乎黑客松 S3 · 赛道一「AI × 知识与探索」· 2 人团队。应用提供中英文、明暗主题与移动端布局；不替用户作选择，也不裁决回答者谁对谁错。

## 两个使用入口

| 功能 | 用户操作 | 代码入口 |
| --- | --- | --- |
| **建议筛选** | 输入问题 → 查看真实知乎摘要中的观点与条件 → 调整自己的处境 → 即时查看已符合、待核对及不符的建议和原因 | `app/xray/`、`components/xray/` |
| **决策推演** | 输入正在考虑的决定 → 回答开场问题、选择路线 → 逐站查看风险与应对 → 生成总结，携带已记录条件进入建议筛选 | `app/pre-mortem/`、`components/pre-mortem/` |

建议筛选支持二选一、多方案与开放方法题。模型负责从摘要中提取结构，用户调整条件后的分流由前端纯函数执行，无需再次等待模型。一个来源可以包含多个观点块，独立来源统计按链接去重；缺失条件不算作满足。

推演区分本地预置剧本与真实资料辅助的实时生成。生成的情境用于探索可能性，与来源摘要分开，不冒充答主或用户的真实陈述。档案保存在本机；跨页携带已提交的条件与自述，现实信息和试算分开，缺失信息保留待答。服务端使用按用户加密的短期情境快照，整轮推演持续读取同一版本，详见 [个人情境机制与限制](docs/PERSONAL_CONTEXT.md)。

## 先体验，再读代码

需要 **Node.js 22 LTS**。在仓库根目录执行：

```powershell
npm.cmd ci
npm.cmd run dev
```

macOS / Linux 使用 `npm`。打开终端给出的地址，通常为 [localhost:3000](http://localhost:3000)。四道建议筛选预置题可直接体验，不需要模型密钥：

| 预置题 | 本地地址 |
| --- | --- |
| 毕业后考研还是直接工作 | [考研与工作](http://localhost:3000/xray/kaoyan_2026) |
| 留在一线还是回家乡 | [城市选择](http://localhost:3000/xray/city_tier_2026) |
| 小团队如何选择 AI 编程工具 | [工具选型](http://localhost:3000/xray/ai_coding_2026) |
| 经常熬夜后如何恢复 | [恢复方法](http://localhost:3000/xray/stay_up_late_2026) |

[决策推演入口](http://localhost:3000/pre-mortem) 有自己的预置场景。自定义问题需要配置真实服务，按 [部署与配置](docs/DEPLOYMENT.md) 将空模板复制为本机环境文件；不要填写真实凭证后提交模板。缺少配置、材料或额度时会提示降级，不生成伪造来源。

## 代码结构

```text
app/                    页面路由与服务端 API
  xray/                 建议筛选：预置题与实时入口
  pre-mortem/           决策推演入口
  api/                  检索、模型、个人情境、实证、授权与收藏接口
components/
  xray/                 条件引擎、沙盘、摘要抽屉、档案、预置资料
  pre-mortem/           开场问答、推演引擎、逐站互动、总结与联动
lib/                    官方接口适配、统一模型传输与容错、个人情境、存储与防护
data/fixtures/          可复现的测试与兼容演示数据
public/                 本地图片、字体、授权文本与主题初始化资源
scripts/                离线校验及维护者资料工具
.github/workflows/      类型、离线回归与构建 CI
docs/                   现行工程说明；archive/ 保留历史方案
outputs/                路演 PPT 与 PDF
```

建议从 [架构与数据流](docs/ARCHITECTURE.md) 开始，再阅读 `xray-engine.ts`、`journey-engine.ts` 的纯逻辑与对应验证脚本。旧 `app/prism/` 与相关接口仍用于兼容流程和收藏文章分析，尚有调用方。

## 数据与服务边界

- **仅使用官方摘要。** `zhihu_search` 单次最多 10 条混排结果；`question_answers` 可补同题摘要，但不提供作者与赞数，需按链接拼接，缺失信息留空。没有他人完整回答内容接口，不通过爬虫补取。
- **材料可追溯。** 预置案例保留真实来源；实时结果校验引文与链接。建议筛选不足 6 个独立来源时降级为真实摘要展示，不凑数。
- **模型结构需校验。** 不依赖 JSON Mode，服务端提取、容错解析并校验结构和引文。失败时提供明确降级。
- **站外资料单独触发。** 官方 `global_search` 链路不阻塞主沙盘；无命中时跳过模型，模型不可用时仅呈现已有资料。高赞与资料等级不保证结论正确。
- **付费请求有边界。** 生产环境采用共享缓存、会话、并发锁、预算及限流；Redis 不可用时拒绝新的付费分析。OAuth 为可选功能。

## 验证与工程规范

```powershell
node scripts/verify-project.cjs
npx.cmd tsc --noEmit --incremental false
npm.cmd run build
git diff --check
```

离线总入口顺序执行 **24 项检查**（1 项仓库卫生检查与 23 个回归脚本），不依赖真实密钥，不请求付费上游。CI 使用 Node 22 执行同样的离线校验、类型检查和生产构建。真实服务连通与 OAuth 多账号隔离需另外验收。

| 说明 | 内容 |
| --- | --- |
| [架构](docs/ARCHITECTURE.md) | 模块职责、接口、两条主流程 |
| [个人情境](docs/PERSONAL_CONTEXT.md) | 自述提取、不可变快照、跨页联动与隐私限制 |
| [AI 传输与容错](docs/AI_RELIABILITY.md) | 统一重试、流式/JSON 容错、阶段预算与负缓存边界 |
| [测试](docs/TESTING.md) | 覆盖范围、执行顺序、真实服务验收边界 |
| [开发约定](CONTRIBUTING.md) | UTF-8、主题、多语言、来源与提交规范 |
| [部署](docs/DEPLOYMENT.md) | 配置、缓存预算、OAuth、公网步骤 |
| [工程决策](docs/DECISIONS.md) | 当前技术取舍及理由 |
| [文档导航](docs/README.md) | 现行说明与历史档案 |
| [路演 PPT](outputs/观点棱镜_路演PPT.pptx) / [PDF](outputs/观点棱镜_路演PPT.pdf) | 项目展示材料 |

## 资源与提交说明

应用自托管字体；Ma Shan Zheng 的 SIL OFL 授权见 [字体目录](public/fonts/)。看山素材与知乎摘要按其来源和比赛使用范围使用，不能据此推定其可自由再分发。本仓库未另行声明统一开源许可证。

GitHub 仓库在 **2026-12-07 前保持 Private**。运行凭证、研究原始资料、依赖、构建产物、调试日志与本机 Agent 记录不纳入源码提交。

普通托管平台通过服务端密钥配置提供 App Key。使用 AI Works 源码部署时，可在本机 `.env.local` 补齐 OAuth 和 Upstash REST 配置，再执行 `node scripts/configure-zhihu-oauth.mjs --write`，把 App Key 加密保存到共享 Redis。部署副本的服务端只配置 App ID、回调与 `ZHIHU_OAUTH_CONFIG_KEY`；App Key 不进入源码包。

用户令牌保存在服务端共享会话，浏览器仅收到 HttpOnly Cookie；一次性 state 在 Redis 中消费，拒绝重放及关联失败的回调。仅列出本人公开收藏夹。收藏回答导向 /xray/search?q=知乎问题链接；文章继续使用已有会话私有摘要分析，不伪装成六来源沙盘。

双账号验收：两套独立浏览器会话 → 登录 → 各自收藏夹 → 回答进新版沙盘 → 文章分析 → 退出 → 过期和重放失败。确认不串账号、响应和日志无令牌。模拟测试不能代替该验收。若平台回调缺少 state，需请官方确认支持方式，不能关闭关联校验绕过。

## 验证

~~~powershell
node scripts/verify-xray-question-intent.cjs
node scripts/verify-xray-live.cjs
node scripts/verify-xray-sources.cjs
node scripts/verify-fact-bench.cjs
node scripts/verify-backend-guards.cjs
node scripts/verify-prism-store-env.cjs
node scripts/verify-xray-merged.cjs
node scripts/verify-zhihu-oauth.mjs
npm run typecheck -- --incremental false
npm run build
~~~

防护测试模拟 Redis REST 和上游，覆盖共享计数、并发锁、缓存隔离、Origin、伪造 IP 头及 Redis 故障时拒绝新分析；不代表已连通真实云端 Redis。真实额度、账号授权、正式域名和审核需单独验收。

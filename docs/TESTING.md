# 测试与验收

使用 Node.js 22 LTS 与锁定依赖。以下离线校验不读取本机环境文件、不要求真实服务密钥；其通过说明对应输入与模拟上游下的契约成立，不能证明真实账号、额度或云端网络已经可用。

## 提交前验证

在仓库根目录执行；Windows 使用 `npm.cmd` / `npx.cmd`：

```powershell
node scripts/verify-project.cjs
npx.cmd tsc --noEmit --incremental false
npm.cmd run build
git diff --check
```

macOS / Linux 将 `npx.cmd`、`npm.cmd` 换为 `npx`、`npm`。总入口顺序执行 27 项离线检查，首个失败即退出非零；不安装依赖、不启动服务、不运行付费检索。

| 覆盖范围 | 可单独执行的脚本（位于 `scripts/`） |
| --- | --- |
| 待提交文件、必要资源与现行文档链接 | `verify-repository.cjs` |
| 建议筛选三态、来源计数、档案与跨页记忆 | `verify-advice-integrity.cjs` |
| 开场问答、题型与推演规则 | `verify-decision-checkup.cjs`、`verify-decision-journey.cjs` |
| 输入适配、3 秒超时、取消与继续入口 | `verify-decision-input-fit.cjs` |
| 问题改写、实时解析、来源收集、条件与观点 | `verify-xray-question-intent.cjs`、`verify-xray-live.cjs`、`verify-xray-sources.cjs`、`verify-xray-setup.cjs`、`verify-xray-stance.cjs` |
| 流式协议与组合回归 | `verify-xray-stream.cjs`、`verify-xray-merged.cjs` |
| 站外资料与引文约束 | `verify-fact-bench.cjs` |
| 请求参数、传输容错、预算限流、共享存储、安全响应 | `verify-llm-request-options.cjs`、`verify-ai-reliability.cjs`、`verify-backend-guards.cjs`、`verify-prism-store-env.cjs`、`verify-security-hardening.cjs`、`verify-security-boundaries.cjs` |
| 个人情境、快照、试算、本地分题记忆与撤回 | `verify-personal-context.cjs`、`verify-local-memory.cjs` |
| 看山多轮咨询、上下文保留与澄清 | `verify-kanshan-condition.cjs` |
| 授权关联、会话与收藏隔离（模拟上游） | `verify-zhihu-oauth.mjs` |

CI 位于 [verify.yml](../.github/workflows/verify.yml)：Node 22 → `npm ci` → 离线校验 → 类型检查 → 生产构建。CI 不注入真实密钥，不运行研究资料生成脚本，也不自动部署。仓库未配置独立 ESLint 检查，现有 `npm run lint` 不作为验收入口。

安全边界回归另外覆盖：无效输入不扣付费预算、分块体积限制与慢读取、预热与正式请求的预算/跨实例复用、来源目录可信读取、收藏分页去重与读取限流、模型输出 token 上限，以及用户内容留在 user 消息中。

## 轻量界面验收

决策推演的新输入会先调用 `mode=input_fit`：服务端从入口计时最多 2.5 秒，单次模型调用计入既有预算；浏览器最多等待 3 秒。建议类允许转去建议筛选或继续，短主题允许补充或直接推演，明确无效/越界输入需修改。超时、未知结果和接口错误继续原推演，不影响正式生成的防护。成功分类仅在当前入口组件内按输入与语言缓存 5 分钟，不持久保存；示例卡不经过这次检查。离线测试使用模拟分类，不能代替真实模型的语义质量验收。

需要观察 UI 时只保留一个开发服务：`npm.cmd run dev -- --port 3010`。检查当前改动的一条代表路径、窄屏/暗色及必要的键盘操作，记录控制台和网络错误；推演长打字可点击 `.jr-stage` 跳过。不要在同一个输出目录并行执行 `next dev` 与 `next build`，否则可能相互覆盖产物。

资料整理、文档调整和离线规则检查不需要额外开启浏览器。最终构建可在只含待提交源文件的隔离副本执行，以检查本机忽略文件是否掩盖缺失的运行资源。

## 需要真实服务的检查

- `verify-zhihu.mjs` 需要已认证的官方工具或对应服务，可能消耗额度并生成本机研究资料；不纳入离线总入口。
- `generate-city-fixture.mjs` 是维护者资料整理工具，需要其真实输入资料，不是常规测试。
- `xray-stance-audit.cjs` 是可选的观点覆盖诊断，不替代核心校验。
- 实时搜索、来源不足降级、模型故障、生产 Redis 写入、正式域名和 OAuth 双账号隔离，需在真实部署环境另外验收。操作方法见 [部署说明](DEPLOYMENT.md)。

提交说明应记录实际运行命令及退出码。不要把模拟通过写成公网部署、正式授权或所有用户路径都已验证。

个人情境回归可单独运行 `node scripts/verify-personal-context.cjs`，覆盖原始补充保留、明确事实映射、试算隔离、版本冲突、用户与题目隔离、加密缓存、快照失效、四种推演调用连续取数及缺失答案保留待答。见 [数据路径与限制](PERSONAL_CONTEXT.md)。

看山条件咨询单独运行 `node scripts/verify-kanshan-condition.cjs`：验证专业背景与近期补充保留、岗位探索不自动选档、澄清回复不补高低档位、较长解释、私有缓存和有界请求。使用合成模型传输，不调用真实服务。

AI 传输与容错回归可单独运行 `node scripts/verify-ai-reliability.cjs`，覆盖字符串感知 JSON 修复、SSE 封帧/尾帧/断流恢复、重试预算统计、跨 Origin 备用密钥隔离、`intent` / `fact-bench` 负缓存旁路、看山/推演协调超时以及兼容接口的 `ServerPolicyError` 显式透传；全部使用离线替身，不访问真实服务。详见 [AI 接口传输与容错规范](AI_RELIABILITY.md)。

实时内容宽容性回归：`node scripts/verify-generous-generation.cjs`。覆盖 0/1/2/6 条摘要、单轴与局部坏轴、逐字依据拒收、保留未分类摘要、旧入口局部成功、无来源 AI 思考站可完成且不计入有依据的应对评分、探索不长期缓存、显式 guided 来源与预算错误透传。全部为离线替身，无真实付费请求。

正常输入与低降级回归：`node scripts/verify-normal-input.cjs`，覆盖超过50字的描述、短主题保留、带引用的安全讨论、生成文案局部修复、纯文本/截断JSON/断流内容保留、清楚的故障原因、失败后立即重试以及按题来源隔离。

环境差异诊断工具可运行 `node scripts/diagnose-runtime.cjs`（开发模式）或加 `--mode production` 对照生产启动配置。`verify-runtime-diagnostics.cjs` 验证该工具不输出凭证和连接地址、不请求外部服务，并正确识别共享存储、预算与缓存模式。

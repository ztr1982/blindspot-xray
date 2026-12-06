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

macOS / Linux 将 `npx.cmd`、`npm.cmd` 换为 `npx`、`npm`。总入口顺序执行仓库检查及 17 个离线脚本，首个失败即退出非零；不安装依赖、不启动服务、不运行付费检索。

| 覆盖范围 | 可单独执行的脚本（位于 `scripts/`） |
| --- | --- |
| 待提交文件、必要资源与现行文档链接 | `verify-repository.cjs` |
| 建议筛选三态、来源计数、档案与跨页记忆 | `verify-advice-integrity.cjs` |
| 开场问答、题型与推演规则 | `verify-decision-checkup.cjs`、`verify-decision-journey.cjs` |
| 问题改写、实时解析、来源收集、条件与观点 | `verify-xray-question-intent.cjs`、`verify-xray-live.cjs`、`verify-xray-sources.cjs`、`verify-xray-setup.cjs`、`verify-xray-stance.cjs` |
| 流式协议与组合回归 | `verify-xray-stream.cjs`、`verify-xray-merged.cjs` |
| 站外资料与引文约束 | `verify-fact-bench.cjs` |
| 请求参数、预算限流、共享存储、安全响应 | `verify-llm-request-options.cjs`、`verify-backend-guards.cjs`、`verify-prism-store-env.cjs`、`verify-security-hardening.cjs`、`verify-security-boundaries.cjs` |
| 授权关联、会话与收藏隔离（模拟上游） | `verify-zhihu-oauth.mjs` |

CI 位于 [verify.yml](../.github/workflows/verify.yml)：Node 22 → `npm ci` → 离线校验 → 类型检查 → 生产构建。CI 不注入真实密钥，不运行研究资料生成脚本，也不自动部署。仓库未配置独立 ESLint 检查，现有 `npm run lint` 不作为验收入口。

安全边界回归另外覆盖：无效输入不扣付费预算、分块体积限制与慢读取、预热与正式请求的预算/跨实例复用、来源目录可信读取、收藏分页去重与读取限流、模型输出 token 上限，以及用户内容留在 user 消息中。

## 轻量界面验收

需要观察 UI 时只保留一个开发服务：`npm.cmd run dev -- --port 3010`。检查当前改动的一条代表路径、窄屏/暗色及必要的键盘操作，记录控制台和网络错误；推演长打字可点击 `.jr-stage` 跳过。不要在同一个输出目录并行执行 `next dev` 与 `next build`，否则可能相互覆盖产物。

资料整理、文档调整和离线规则检查不需要额外开启浏览器。最终构建可在只含待提交源文件的隔离副本执行，以检查本机忽略文件是否掩盖缺失的运行资源。

## 需要真实服务的检查

- `verify-zhihu.mjs` 需要已认证的官方工具或对应服务，可能消耗额度并生成本机研究资料；不纳入离线总入口。
- `generate-city-fixture.mjs` 是维护者资料整理工具，需要其真实输入资料，不是常规测试。
- `xray-stance-audit.cjs` 是可选的观点覆盖诊断，不替代核心校验。
- 实时搜索、来源不足降级、模型故障、生产 Redis 写入、正式域名和 OAuth 双账号隔离，需在真实部署环境另外验收。操作方法见 [部署说明](DEPLOYMENT.md)。

提交说明应记录实际运行命令及退出码。不要把模拟通过写成公网部署、正式授权或所有用户路径都已验证。

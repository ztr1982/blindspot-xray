# 配置与部署

本项目包含 Next.js API Routes，需要可运行 Node.js 服务的环境，不能只上传静态页面。GitHub 仓库在 **2026-12-07 前保持 Private**；公开体验地址不要求同时公开源码。

## 本地配置

Node.js 22 LTS，使用 `npm ci` 安装锁定依赖。预置题无需服务密钥。要运行实时请求，将根目录 `.env.example` 复制为 `.env.local`，仅在本机填写真实配置；Windows 可用 `Copy-Item .env.example .env.local`。

本地开发可使用已认证的官方 `zhihu-cli`；生产环境（包括本机 `next start`）使用官方 HTTP 和共享 Redis，不依赖本机认证。模型供应商需兼容当前请求协议；应用不假定存在 JSON Mode。

| 配置 | 用途 |
| --- | --- |
| `ZHIHU_ACCESS_SECRET` | 知乎 HTTP 访问，生产实时请求必填 |
| `ZHIHU_API_BASE_URL` | 官方 API 地址，默认值见空模板 |
| `LLM_API_KEY`、`LLM_BASE_URL`、`LLM_MODEL` | 模型连接；地址按供应商文档填写 |
| `NEXT_PUBLIC_APP_URL` | 当前环境的实际访问地址，用于同源请求校验；生产填 HTTPS |
| `NEXT_PUBLIC_SITE_URL` | 可选，页面分享元信息的基地址；`app/layout.tsx` 读取此项，生产宜与正式地址一致 |
| `UPSTASH_REDIS_REST_URL`、`UPSTASH_REDIS_REST_TOKEN` | 一整对可写 Redis REST 配置 |
| `KV_REST_API_URL`、`KV_REST_API_TOKEN` | Vercel 集成可自动注入的替代配置，不能与上一套交叉拼接 |
| `DEPLOYMENT_TARGET` | 非 Vercel 云端可填 `cloud`；生产环境默认启用云端保护 |
| `DAILY_MODEL_CALL_LIMIT` | 模型调用日上限，默认 60，包含分类与重试 |
| `DAILY_SOURCE_READ_LIMIT` | 推演检索与收藏读取的日上限，默认 150，按实际发起的资料读取计数 |
| `IP_RATE_LIMIT` | 单 IP 十分钟普通 POST 数；代码未配置时普通桶 45、预热桶 60，空模板显式设为 10 |
| `TRUSTED_IP_HEADER` | 仅在确认入口代理覆盖该头后填写 |

`NEXT_PUBLIC_*` 会进入公开配置，只能放公开地址，不能放凭证。模型额度可能低于应用预算，以实际账户查询为准。

## 共享存储与防刷

`lib/prism-store.ts` 优先读取显式 `UPSTASH_REDIS_REST_*`，仅当两项均为空时才选择完整的 `KV_REST_API_URL` / `KV_REST_API_TOKEN`。只读令牌不能用于会话、预算与限流写入；`KV_URL` / `REDIS_URL` 不是本项目使用的 REST 连接方式。

- 分析、改写与实证使用共享缓存；常规结果有效期 30 分钟，缓存键包含版本、语言和相应内容。实证缓存需包含完整材料身份，不能仅按卡片 ID 复用。
- 同题生成使用带过期和所有者校验的跨实例锁，避免重复付费调用。
- 模型调用、推演检索与收藏读取各按实际调用计入对应的北京时间日预算。推演预热与正式请求复用同一次素材采集，缓存命中不重复计数。
- 受保护 POST 要求同源 Origin，并在读取请求体前应用共享限流；Origin 不充当账号认证。实际字节通过有大小与读取时限的流读取校验，缺少 Content-Length 也受限制。推演在细分模式前另有基础入口桶，限额为普通桶的 4 倍，上限 1000。
- 收藏 GET 使用独立 IP 读取桶（未配置时 120 次/十分钟；显式 IP_RATE_LIMIT 的 6 倍，上限 1000）及每会话 60 次/十分钟；同页并发复用，分页前导零统一规范化。
- 实时推演的客户端来源目录只用于选择 ID；摘要与元数据回读服务端可信目录，保留 24 小时以支持当前推演。服务端记录缺失或过期时不再把客户端内容当作真实出处，需要重新整理这道题；预置剧本仍使用随应用交付的真实资料。
- 三条旧模型接口保留现有输出结构，分别设置输出 token 上限：处境分析 4096、结论 1024、补充分析 2048；响应实际读取不超过 128 KiB。
- Vercel 使用平台覆盖的 `x-vercel-forwarded-for`。其他平台仅在确认代理覆盖规则后填写可信头；无法确认 IP 时进入保守共享组，不信任任意客户端提供的转发头。
- 生产 Redis 缺配或故障时停止新的付费分析；内存计数仅供本地开发。

## 公网部署步骤

1. 在目标平台核对 Node.js / Next.js 支持、请求最长时限、环境变量入口和出站 HTTPS 网络。
2. 使用 `npm ci`、`npm run build`，以 `npm run start -- --hostname 0.0.0.0 --port 平台端口` 启动；端口参数以平台要求为准。Windows 使用 `npm.cmd`。
3. 配置真实知乎、模型、可写 Redis 及当前环境的访问地址。凭证通过平台环境变量注入，源码包不包含本机配置或凭证。
4. 验证预置题、真实实时请求、材料不足与服务故障降级、Redis 写入和预算行为。预览、正式环境分别设置地址。
5. 需要平台审核时，以工作台审核结果与未登录访问正式 Host 的结果为准，不能把构建成功或 preview 地址记为正式通过。

知乎 AI Works 主环境的部署与审核规则应在登录工作台按当时要求确认；外部 Redis、网络和长请求时限未经实测不能宣称已支持。Vercel 可作为备选环境，导入私有仓库并选择 Next.js，配置同一套服务端变量。

AI Works 的云函数执行时限须在 CloudBase 层设置。生成部署包后，核对根目录 `cloudbaserc.json` 的 HTTP 函数条目包含 `"timeout": 180`。Next.js 路由里的 `maxDuration` 不会改写云函数配置。云函数返回 433 和 `Invoking task timed out after 3 seconds` 时，先核对实际运行的函数时限。

EdgeOne 的回源超时独立于云函数执行时限。实时分析的 POST 响应中断后，客户端用请求标识从共享存储取回同一次分析的结果，不重新发起生成。上线验收应提交一道未缓存的新题，确认断线后能继续等到完整沙盘。

部署包排除 `.git`、环境文件（可保留空模板）、`node_modules`、`.next`、本机协作资料、研究原始数据和日志。使用源码包部署前，应检查实际打包清单；`.vercelignore` 只作用于对应平台，不是所有平台的通用打包规则。

## 可选 OAuth 与收藏夹

OAuth 不阻塞游客沙盘。配置 `ZHIHU_OAUTH_APP_ID`、`ZHIHU_OAUTH_APP_KEY`、`ZHIHU_OAUTH_REDIRECT_URI`；回调地址须与平台登记一致，例如 `https://正式域名/api/auth/zhihu/callback`。应用密钥与搜索密钥不同。

用户令牌保存在服务端共享会话，浏览器只接收 HttpOnly Cookie；一次性 state 在 Redis 中消费，拒绝重放与授权关联失败。仅读取本人公开收藏夹：收藏回答进入 `/xray/search`，收藏文章走兼容的会话私有摘要分析，不伪装为多来源沙盘。

真实验收应使用两套独立浏览器会话：分别登录、访问各自收藏夹、打开回答与文章、退出，再检查过期与重放失败；确认不串账号且响应与日志无令牌。离线 OAuth 测试不能代替该过程。如果上游回调不能提供 state，应先与官方确认，不关闭关联校验绕过。

## 个人情境服务

个人情境复用现有 Redis，无新增 npm 包或环境变量；随机匿名 HttpOnly Cookie 派生独立加密密钥，存储值使用 AES-256-GCM。正式环境必须通过 HTTPS，同源访问 API；禁止记录 Cookie 或解密后的私人内容。记录与不可变快照最多保留 24 小时，私人估算缓存为 30 分钟。服务使用独立 `personal` IP 桶（默认 120 次/十分钟，显式 IP_RATE_LIMIT 的 12 倍，上限 1000），保存情境不扣模型或资料请求预算。

上线需要分别验证两套浏览器不串数据、刷新后同轮快照一致、删除和过期后拒绝读取、Redis 故障时无错误预填。浏览器本地档案的保留机制与服务端 TTL 不同；详见 [个人情境契约与限制](PERSONAL_CONTEXT.md)。

## 模型传输、备用源与云端诊断

- 全部大模型调用由 `lib/llm-transport.ts` 与 `lib/llm-deadlines.ts` 协调超时与单轮至多 2 次尝试（含重试扣费、字符串感知 JSON 修复与防负缓存）；详见 [AI 接口传输与容错规范](AI_RELIABILITY.md)。
- 可选备用配置环境变量（仅在维护者按需接入时通过平台注入，不写入仓库模板）：`LLM_FALLBACK_MODEL`、`LLM_FALLBACK_BASE_URL`、`LLM_FALLBACK_API_KEY`。跨不同 Origin 时必须单独配置 `LLM_FALLBACK_API_KEY`，系统不会把主 `LLM_API_KEY` 自动发往第三方地址。
- 若线上出现频繁降级，请依次排查：① 目标云端环境变量（含 `UPSTASH_REDIS_REST_*` / `KV_REST_API_*`、`LLM_*` 与 `DAILY_LIVE_LIMIT` / `DAILY_MODEL_CALL_LIMIT` / `DAILY_SOURCE_READ_LIMIT`）；② 平台函数最长执行时限是否覆盖 `/api/xray/analyze`（建议 `maxDuration = 180`）与 `/api/xray/pre-mortem`（建议 `120`）；③ 服务端日志中的脱敏 `[ai-recovery]` 事件码（`MODEL_TIMEOUT`、`MODEL_DAILY_LIMIT`、`SHARED_STORE_UNAVAILABLE`、`MODEL_OUTPUT_TRUNCATED` 等）与兼容路由响应头 `X-AI-Fallback-Reason`。

## 排查“本机可用，队友或线上不可用”

在项目根目录执行 `node scripts/diagnose-runtime.cjs`；如果使用 `npm run start`，执行 `node scripts/diagnose-runtime.cjs --mode production`。脚本只输出 Git/依赖版本、关键源码指纹、配置存在性、匿名连接与模型指纹、预算阈值以及缓存模式；不输出密钥或连接地址，不触发模型、知乎或Redis请求。可以把报告发给协作者，不要直接发送 `.env.local`。

对照时依次确认：

1. `git.head` 和关键文件 `fingerprints` 一致；拉取源码后用 `npm ci` 安装锁文件中的依赖，建议统一 Node 22 LTS。`npm run start` 使用上次构建的 `.next`，拉取新代码后还需重新执行 `npm run build`。
2. `.env.local` 被 Git 忽略是正常行为，各环境要自行配置；空模板 `.env.example` 应入库，真实凭证不应提交。
3. 开发模式没有 Redis 时使用进程内缓存/计数，重启会重置；生产模式需要共享 Redis，计数会跨实例持续。本机执行 `npm run start` 同样属于生产模式，绑定 `127.0.0.1` 不会改变此规则。开发模式若填了 Redis 同样优先使用它；连接指纹相同意味着可能共用计数，不能假设本机与线上预算独立。
4. `DAILY_*` 为全站预算。缓存命中不重复消耗分析预算；首次实时请求、不同标点的问题、刷新和其他功能可能走不同路径。HTTP200的SSE仍可能携带DAILY_LIMIT等业务错误，应看终态事件。
5. 浏览器历史快照可直接显示旧结果而不发分析请求。比较时可用独立浏览器会话；不要为了排障直接删除用户记忆。
6. `.next` 和 `node_modules` 应排除在Git之外，各机器重新构建。开发服务与生产构建不能共用同一输出目录并行运行。
7. 生产模式的 `NEXT_PUBLIC_APP_URL` 必须与浏览器实际访问的 Origin 一致，包括协议、主机和端口；`localhost` 与 `127.0.0.1` 不相同。地址不匹配会返回 `INVALID_ORIGIN`，不应通过关闭同源检查解决。

诊断报告描述的是单独诊断进程按所选模式加载的配置，不读取已经运行的服务环境；改环境变量后应让实际服务重新加载。它也不能代替云平台函数最长时限、代理流式转发和供应商账号额度的实际验证。

# 破盲 X-Ray · BlindSpot X-Ray

输入纠结的问题，比较知乎建议成立的条件；调整自己的处境，沙盘与条件表即时重新分流。支持中英文界面，以及二选一、多方案选型、开放方法三类题型。条件控件根据本题生成 2–4 个，保留真实生效的递进滑块与类别多选；抽屉区分核心观点和条件冲突，并过滤无实质观点的评论。不会替用户判定谁对谁错。

## 本地启动

需要 Node.js 22 LTS。在项目目录依次执行：

1. npm ci 安装锁定依赖。
2. 复制 .env.example 为 .env.local，在本机填写配置；不要把密钥发到聊天或提交到 GitHub。
3. npm run dev，打开终端显示的本地地址，通常是 [http://localhost:3000](http://localhost:3000)。

Windows 若阻止 npm.ps1，可使用 npm.cmd。预置案例可在未配置模型时查看；新问题需要真实服务配置。仅本地开发允许使用已认证的官方 zhihu-cli。生产环境（含本机 next start）必须配置 HTTP 密钥和共享 Redis。

## 两条资料链路

- **知乎经验链路**：问题 → 可选行动问题改写 → 官方摘要检索 → 模型提取条件 → 至少 6 个独立回答或文章进入沙盘。每个来源最多一张卡，保留真实作者、赞同、编辑时间、链接及逐字核验的核心观点和条件引文。明确的选型、方法题直接分析；分类临时失败时尝试分析原问题。
- **站外实证链路**：独立的 /api/xray/fact-bench 使用官方 global_search，排除知乎主域及子域，只保留 HTTPS、L3–L5 来源。模型仅能引用已有来源及逐字摘要；引文核验失败就不显示该条佐证。无站外命中不调模型，模型不可用则仅展示已有资料。

站外链路按用户操作独立触发，不阻塞主沙盘。高赞、平台等级及认证是选源信号，不保证事实正确。匹配个人条件也不等于事实核验。

zhihu_search 每次最多 10 条，仅返回摘要；question_answers 不提供作者和赞数，缺失信息不得补造。没有他人全文接口，禁止爬取网页全文。精选评论无独立赞数，仅作所属来源补充。模型不依赖 JSON Mode，服务端自行解析及校验。

## 共享缓存、预算与防刷

lib/prism-store.ts 复用 Upstash Redis REST；密钥仅用于服务端。支持两种配置：

- 自行配置整对 UPSTASH_REDIS_REST_URL、UPSTASH_REDIS_REST_TOKEN。
- Vercel 原生集成自动注入的整对 KV_REST_API_URL、KV_REST_API_TOKEN，不需要手动复制密钥。

优先读取显式 UPSTASH 配置，只有两项都为空时才使用 KV 配置；不会跨两套配置混用地址和令牌。KV_REST_API_READ_ONLY_TOKEN 是只读令牌，不能用于预算、限流或会话写入。KV_URL、REDIS_URL 是另一种连接方式，本项目的 REST 请求不使用它们。

- 分析、改写、对账共享缓存 30 分钟；标识包含版本、语言和内容。对账缓存包含完整卡片，不能只按卡片 ID 复用。
- 跨实例锁避免同题同时生成，具有过期时间和所有者校验；撞上同题任务会提示稍后重试。
- DAILY_LIVE_LIMIT 默认 15，新旧分析、收藏文章、站外对账共享北京时间日预算。失败也计入，缓存命中不扣。确认账户实际额度后，评测期可调到 50–80，例如 60。
- DAILY_MODEL_CALL_LIMIT 限制模型请求总次数，默认分析预算的 4 倍；分类、重试和旧接口直接模型调用也受保护。实际平台额度可能更低，以账户查询为准。
- 受保护的 POST 必须提供同源 Origin，并共用单 IP 十分钟限流（默认 10 次）。Origin 不是身份认证，IP 与全局预算仍然必需。
- Vercel 信任平台覆盖的 x-vercel-forwarded-for。其他平台需先确认代理确实覆盖相应请求头，再填写 TRUSTED_IP_HEADER。无法确认 IP 时保守归入同一限流组，不信任客户端随意提供的 X-Forwarded-For。
- 生产 Redis 缺配或故障时停止新付费分析，不降级为没有全局保护的内存计数；内存模式仅限本地开发。
- 旧 analyze / analyze-situation / conclusion / supplement-analysis 接口仍被旧页面引用，保留并加入同源、防刷和预算保护；旧 search-questions 的实时搜索也加入共享缓存与同一日预算。

## 公网部署

**GitHub 仓库在 2026-12-07 前继续保持 Private。公开作品链接不要求公开源码。**

应用含 Next.js API Routes，不能只上传静态页面。服务端必填 ZHIHU_ACCESS_SECRET、三项 LLM_*、一整对 Redis REST 配置（UPSTASH_REDIS_REST_* 或 Vercel 自动注入的 KV_REST_API_URL / KV_REST_API_TOKEN）、实际 HTTPS NEXT_PUBLIC_APP_URL。非 Vercel 云端可设置 DEPLOYMENT_TARGET=cloud，生产环境默认也启用云端保护，不能依赖本机 CLI。服务器须允许访问知乎、模型和 Redis 的 HTTPS 地址。

### 知乎 AI Works 主环境

1. 在登录后的工作台核对 Next.js / Node 部署要求、环境变量入口、构建与启动命令。一般使用 npm ci、npm run build，启动 npm run start -- --hostname 0.0.0.0 --port 平台分配端口；端口格式以平台实际要求为准。
2. 提交仅含源码和依赖清单的包，排除 .env*、.git、_research、node_modules、.next、日志及凭证。运行时密钥在平台单独配置。
3. 验收预览实例后提交审核。等平台显示审核通过，并用未登录浏览器打开正式 Host，才可标为正式公网链接；不能把 preview 地址标为已过审。
4. 外部 Redis 写入、出站网络、请求头和长请求时限须实测；未经验证不得宣称已支持或已上线。

### Vercel 备用环境

导入团队私有仓库，选择 Next.js；配置相同服务端变量。正式、预览环境的 NEXT_PUBLIC_APP_URL 各自匹配访问域名。已有 .vercelignore 排除本机资料。构建成功、配置齐全且真实请求通过，才算备用环境可用。

## OAuth 与收藏夹

OAuth 是可选增强，不阻塞游客沙盘。需要真实 ZHIHU_OAUTH_APP_ID、ZHIHU_OAUTH_APP_KEY 和登记一致的 ZHIHU_OAUTH_REDIRECT_URI，例如 https://正式域名/api/auth/zhihu/callback。应用密钥与搜索密钥不同。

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

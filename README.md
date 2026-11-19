# 观点棱镜 Viewpoint Prism

观点棱镜帮助你比较同一道知乎问题下的不同建议。选中自己的实际处境后，页面会按条件把观点分为契合、冲突和未表态三组，并显示本批摘要尚未覆盖的维度。

## 3 步本地启动

先用 GitHub Desktop 克隆团队仓库，切到 `main`，并安装 Node.js 22 LTS（含 npm）。在已克隆的 `viewpoint-prism` 文件夹里打开终端。

1. 安装锁定版本的依赖。

   ```powershell
   npm ci
   ```

2. 启动开发服务器，保持这个终端打开。

   ```powershell
   npm run dev
   ```

3. 用浏览器打开 [http://localhost:3000](http://localhost:3000)。如果终端显示了其他端口，打开终端里的 `Local` 地址。点开「毕业后，考研还是找工作？」并选一个处境，确认观点卡会重新排序。体验结束后，在终端按 `Ctrl+C` 停止。

Windows PowerShell 如果提示 `npm.ps1` 无法运行，可把上述命令里的 `npm` 换成 `npm.cmd`。

## 当前功能

首页的考研、转行、城市选择三个案例均使用已保存的真实知乎回答摘要。点预置卡片或粘贴这三题的知乎链接，都可以直接比较观点，无需联网或配置密钥。要分析新题，在首页粘贴知乎问题或回答链接，点击「折射观点」。本地服务会读取同题摘要，再用模型生成有引文的条件标签。

实时分析需要在服务端配置 ZHIHU_ACCESS_SECRET 和 .env.example 中的三项模型配置。本机也兼容已认证的官方 zhihu-cli，云端使用官方 HTTP API。密钥仅放本地 .env.local 或托管平台环境变量。

每日新题或文章分析预算默认 15 次，可用 DAILY_LIVE_LIMIT 调整，按北京时间计。失败尝试也计入预算。成功问题结果保留 24 小时，30 分钟内直接复用。配置共享 Redis 后，多实例共用预算、会话和结果。本地单进程可使用内存存储。

## 检查

安装依赖后，可运行 `npm run typecheck` 做类型检查，运行 `npm run build` 验证生产构建。

## 知乎登录与收藏夹

首页的「登录知乎 · 我的收藏夹」进入 /favorites。用户经知乎官方页面登录并授权后，可选择本人的公开收藏夹和内容。点击回答会分析同题摘要，点击文章会分析该篇公开摘要的主张和适用条件。摘要不足时会提示返回知乎阅读。文章结果限定当前应用会话访问，退出后无法从原结果链接查看。

配置 ZHIHU_OAUTH_APP_ID、ZHIHU_OAUTH_APP_KEY、ZHIHU_OAUTH_REDIRECT_URI 和 ZHIHU_ACCESS_SECRET。应用凭证从赛事项目页获取，Access Secret 从开放平台获取，两者用途不同。回调地址需登记为 https://实际域名/api/auth/zhihu/callback，本地调试可使用平台接受的 localhost 地址。

应用校验一次性 state 后，在服务端交换 token、读取用户信息和建立随机会话。浏览器仅收到 HttpOnly 会话 Cookie，用户 token 保留在服务端存储。官方资料曾记录回调不返回 state，若实际应用也存在该情况，需先向平台确认支持方式，代码会拒绝未通过关联校验的回调。

## 公网部署

使用 Vercel 托管现有 Next.js 项目时，需要完成以下配置。

1. 登录自己的 Vercel 账号，导入这个私有仓库，框架选择 Next.js。Vercel 项目访问设为公众可访问，GitHub 仓库权限按团队要求管理。
2. 在 Upstash 创建 Redis，取得 REST URL 和 REST TOKEN，填入 Vercel 环境变量 UPSTASH_REDIS_REST_URL、UPSTASH_REDIS_REST_TOKEN。共享存储用于登录关联、会话、缓存和预算。
3. 在 Vercel 配置知乎 Access Secret、三项 LLM 配置、OAuth App ID/Key，发布后将正式域名的完整回调地址登记到知乎，并同步设置 ZHIHU_OAUTH_REDIRECT_URI。
4. 重新部署后，用两个独立浏览器账号测试登录、本人公开收藏夹、文章折射、退出和过期。检查两人数据互不串用，以及请求和响应中不包含令牌。

本地也可用已登录的 Vercel CLI 执行 npx vercel --prod。项目通过 .vercelignore 排除本机密钥、研究材料和 Git 元数据。运行时环境变量在托管平台单独配置。

缺少凭证时 /favorites 会如实显示待配置，首页三道真实离线案例仍可体验。上线验收必须以真实 HTTPS 授权和账号测试为准，模拟接口验证通过仅代表代码行为通过。

OAuth 集成验证可运行 node scripts/verify-zhihu-oauth.mjs，测试使用模拟上游，不会调用真实账号和模型。

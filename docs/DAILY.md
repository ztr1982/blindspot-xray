# 《观点棱镜》每日开发日志（DAILY）

> 按「日期｜今日完成｜卡点｜明日第一步」逐日记录，作为团队同步与原创研发历程记录。

---

## 2026-11-16（阶段一 · 关卡 1｜前端启动与设计定案）

### 今日完成
1. **仓库与底座状态核查**
   - 检查 `git status`（`main` 分支工作区干净，与 `origin/main` 同步）及根目录结构，确认队友尚未提交 `package.json` 与 Next.js 项目骨架；遵守分工边界，未提前创建 `app/` 目录。
2. **4 项核心产品设计定案**
   - **视觉风格**：暖白杂志风（`#FAFAF7` 背景 + 知乎蓝主色 + 8 维光谱色胶囊），阶段一不做复杂动效。
   - **处境表达形式**：全量采用“具体人话二选一”胶囊（严禁“高/中/低”），观点地图默认展开本题分歧最大的 3 个维度，其余 5 维折叠。
   - **右栏模块**：保留 8 维条件覆盖雷达图（直观呈现答主覆盖、用户处境与缺失维度）。
   - **首批 3 个预置问题**：
     1. `example_kaoyan`：考研还是直接工作？
     2. `example_career_switch`：文科/天坑专业要不要转行？
     3. `example_city_choice`：回老家体制内还是留一线打拼？
3. **完成 3 题 × 8 维人话文案与前端假数据契约**
   - 新建 `docs/mockPrism.json`，严格对齐 `docs/开发总计划书.md` §2.3 的 `PrismResult` 结构；每题 6 张卡片，覆盖 `topDivergence` 三态分流、`blindSpots` 严格 0 覆盖统计自洽，以及 `authorName`/`voteupCount` 为 `null` 时的“知乎回答”降级样本。

### 当前卡点 / 协同等待项
- 等待队友初始化 Next.js + Tailwind 骨架（`package.json`、`README.md`）并查询 `question_discovery` 官方日额度。

### 明日第一步（11.17 · 关卡 2）
- 拉取队友初始化的 Next.js 底座后，验证本地 `npm install && npm run dev`，开始编写首页（`app/page.tsx`）与 3 张预置问题跳转卡片。

---

## 2026-11-16（阶段一 · 关卡 2｜最小 Next.js 底座 + 首页与路由骨架）

### 今日完成
1. **特批搭建最小 Next.js + Tailwind CSS 运行底座**
   - 创建 `package.json`、`tsconfig.json`、`next.config.mjs`、`postcss.config.mjs`、`tailwind.config.ts`、`app/layout.tsx`、`app/globals.css`，保持 `.gitignore`、`.env.example`、`AGENTS.md` 与基准文档原封不动。
2. **锁定 8 维光谱色映射与前端类型契约**
   - 新建 `components/prism-constants.ts`，定义 `PrismResult` 等 TypeScript 类型、8 维光谱色 Hex/Tailwind 映射表与 `docs/mockPrism.json` 只读读取工具。
3. **完成暖白杂志风首页与观点地图路由承接页**
   - 新建 `app/page.tsx` 与 `components/HomeSearchBar.tsx`，呈现产品定位、常驻免登录状态徽标、收藏夹导入占位入口、问题输入舱与 3 张可点击预置问题卡片（标明“XX 条回答摘要”、核心分歧光谱点、⚠ 集体盲区）。
   - 新建 `app/prism/[id]/page.tsx`，确保从首页点击任意预置卡片跳转 `/prism/[questionId]` 不报 404，并为关卡 3 三栏主屏预留承接结构。

### 当前卡点 / 协同等待项
- 提醒队友 Pull 最新 `main` 后直接使用本底座，避免重复初始化 `package.json`；继续协同推进 `README.md` 与双接口验证脚本。

### 下一步（关卡 3）
- 实现观点地图三栏静态骨架（顶部核心分歧与盲区、左栏二选一处境选择器、中栏观点卡静态排版、右栏 8 维条件雷达图基础绘制）。

---

## 2026-11-16（阶段一 · 关卡 3｜观点地图三栏静态骨架与 8 维雷达图）

### 今日完成
1. **完成观点地图三栏响应式骨架（`app/prism/[id]/page.tsx`）**
   - 顶部 2 行：呈现返回首页按钮、`● 静态保底 · XX 条回答摘要` 徽标、一句话核心分歧点，以及统计式 `⚠ 集体盲区` 横条与 `去知乎问一下 ↗` 导流按钮。
2. **完成左栏处境选择器（`components/DimensionSelector.tsx`）**
   - 默认展开 `topDivergence` 分歧最大的 3 个维度，其余 5 维支持折叠/展开；全部采用具体人话二选一文案（无“高/中/低”）。
3. **完成中栏观点卡静态排版（`components/ViewpointCard.tsx`）**
   - 每张卡展示一句话主张、8 维光谱标签与前提理由、`[摘要]` 徽标与摘要片段（无“全文/原文”）、`authorName`/`voteupCount` 为 `null` 时优雅降级为“知乎回答”、可追问提示与 `去知乎看原回答 ↗` 外链。
4. **完成右栏纯 SVG 8 维条件覆盖雷达图（`components/ConditionRadarChart.tsx`）**
   - 绘制 8 维光谱色顶点与答主条件覆盖多边形，并在图下方列出 8 维覆盖统计与盲区高亮。

### 下一步（关卡 4）
- 接入纯前端 0 延迟确定性分流机关：点击左栏处境胶囊实时比对卡片 `tags`，将卡片重排为「契合置顶 / 冲突压暗折叠 + 冲突原因 / 未表态」三组，再点一次恢复原状，并同步更新雷达图与状态提示。

---

## 2026-11-16（阶段一 · 关卡 4｜渐进式三步寻答流 + 0 延迟分流机关）

### 今日完成
1. **升级为渐进式三步垂直寻答流（`app/prism/[id]/page.tsx` + `components/PrismExplorer.tsx`）**
   - 取消原左中右三栏并排，重构为从上到下「Step 1 先勾选处境 → Step 2 折射观点卡片 → Step 3 八维雷达与集体盲区收尾」的沉浸式寻答体验。
2. **改造 Step 1 处境选择器（`components/DimensionSelector.tsx`）**
   - `topDivergence` 3 维以横向三列卡片默认铺开，支持点选/再点取消、展开其余 5 维以及「重置已选处境」。
3. **打通纯前端 0 延迟三态分流与重排（`components/PrismExplorer.tsx` + `components/ViewpointCard.tsx`）**
   - 契合卡（`matched`）亮青绿左条置顶并标出契合标签；未表态卡（`neutral`）灰虚线居中；冲突卡（`conflicted`）沉底、压暗并盖上琥珀色具体冲突原因警示条，默认折叠摘要正文并提供「仍然展开看看」开关。
   - 顶部实时展示「已选 X 项 · 契合 Y 条 · 排雷 Z 条 · 未表态 W 条」寻答结论条。
4. **整合 Step 3 底部全局复盘洞察舱（`components/ConditionRadarChart.tsx`）**
   - 将 8 维雷达图与统计式集体盲区警示、`去知乎问一下 ↗` 按钮整合到页底双栏，并在雷达图顶点同步高亮用户在 Step 1 关注的维度。

### 阶段一总结与下一步（阶段二）
- 阶段一前端 4 关已全部完成并跑通本地构建；下一步（阶段二）等待队友接入 3 份真实知乎双接口 `fixture` 数据并继续打磨三态视觉反差、追问抽屉与移动端细节。

---

## 2026-11-16（阶段二 · 关卡 5｜三态视觉强化 + 随机身份 + 雷达图联动）

### 今日完成
1. **强化三态视觉反差（`components/ViewpointCard.tsx`）**
   - 契合卡：左侧加粗青绿竖条（`border-l-[6px] border-l-emerald-500`）与「✓ 契合你的处境：[标签名]」；
   - 冲突卡：折叠态整体压暗至 `opacity-40`，仅显示琥珀色冲突原因条（明确“你选了「XX」，该答主基于「YY」（原因：…）”）与主张标题，提供「仍然展开看看」按钮，点击后恢复 `opacity-100` 并展开 `[摘要]` 与溯源链接；
   - 未表态卡：灰虚线边框并标注「未在已选维度表态」。
2. **新增「随机身份」一键演示按钮（`components/PrismExplorer.tsx` + `components/DimensionSelector.tsx`）**
   - 点击从当前题目的 `dimensionOptions` 中随机选 2～3 个维度与已有选项，连点切换新组合；若抽中补充维度自动展开呈现，旁设「重置已选处境」。
3. **升级 Step 3 雷达图联动（`components/ConditionRadarChart.tsx`）**
   - 未选处境时保持原样；选中后在对应轴加粗标签、绘制光谱色圆环并叠加「你的处境」虚线轮廓，图例清晰区分 `答主覆盖 / 你的处境 / 集体盲区`。

### 下一步（关卡 6）
- 等待接入或准备追问详情抽屉与真实 `fixture` 数据联调。

---

## 2026-11-16（阶段二 · 关卡 6｜卡片详情抽屉 + 追问话术）

### 今日完成
1. **新增卡片详情抽屉（`components/CardDetailDrawer.tsx`）**
   - 展示分流状态条（契合/冲突/未表态，冲突卡带完整冲突原因）、一句话主张、`[摘要]` 片段、8 维适用前提明细；缺作者或赞数时只显示“知乎回答”。
   - 追问话术支持一键复制（优先 Clipboard API，失败降级 textarea + execCommand，再失败提示手动复制），提供「去评论区问 ↗」与「去知乎看原回答 ↗」外链（跳转回答页，不伪造评论锚点）。
   - 支持 ✕ / 点击遮罩 / Esc 关闭，打开时锁定背景滚动；无滑入动画。
2. **接入入口与状态同步（`components/ViewpointCard.tsx`、`components/PrismExplorer.tsx`）**
   - 每张卡（含折叠的冲突卡）新增「查看详情与追问 →」按钮；抽屉状态随已选处境实时同步。

### 下一步（关卡 7）
- 打磨左栏人话文案并检查 3 个预置题的选项（11.24 任务），待你指令。

---

## 2026-11-17（阶段二 · 关卡 7｜人话文案打磨 + 数据读取层收口）

### 今日完成
1. **数据读取层收口（`components/prism-data.ts` + `components/prism-constants.ts`）**
   - 将所有对 `docs/mockPrism.json` 的直接读取收口到 `components/prism-data.ts` 唯一入口（`getPresetList`、`getPrismById`、`matchPresetByQuery`），并标注后续切换真实 `fixture` / `/api/analyze` 的唯一替换点；`components/prism-constants.ts` 仅保留类型与 8 维光谱常量。
2. **全量人话文案打磨（`docs/mockPrism.json` + 首页/地图/抽屉组件）**
   - 逐一精修 3 个预置题的 48 条二选一选项文案（全部改为第一人称人话、互斥且单个不超过 14 字，同步对齐卡片标签 `label`），严守所有 `value`、`dimension` 与数据结构零改动。
   - 精简首页、Step 1/2/3、分流结论条、冲突原因条与详情抽屉引导语，去掉冗长书面语与研发内部表述，做到外行 3 秒看懂操作路径。

### 下一步（阶段三）
- 推进「我的处境备忘录」页面、3 种降级空态与移动端适配。

---

## 2026-11-18（阶段三 · 关卡 8｜我的处境备忘录 + 三棱镜折射过场 + FLIP 动效）

### 今日完成
1. **我的处境备忘录与 URL 筛选同步（`components/PrismMemoModal.tsx` + `components/PrismExplorer.tsx` + `components/clipboard.ts`）**
   - 勾选/取消处境时通过 `window.history.replaceState` 同步 `?c=dim:val,...` 到 URL，打开链接即可自动还原处境筛选；
   - 选中 ≥1 项时底部出现高对比悬浮入口条，点击打开「我的处境备忘录」整理视图（含顶部免责声明条、5 大板块、一键复制纯文本备忘录与复制筛选链接，支持 Esc/遮罩/✕关闭）。
2. **三棱镜折射过场（`components/PrismRefractionOverlay.tsx` + `components/HomeSearchBar.tsx` + `components/PresetCards.tsx` + `app/globals.css`）**
   - 实现左侧白光射入、右侧散出 8 维光谱色的极简 SVG 折射过场与 3 步动态进度说明；
   - 接入首页链接请求 `POST /api/analyze` 等待期间（支持 `AbortController` 跳过不卡死、失败正常显示错误）及预置卡片/关键词跳转（约 2.6 秒，带「跳过直接进入 →」）；直接打开或刷新 `/prism/[id]` 秒开不弹过场。
3. **卡片分流 FLIP 轻动效（`components/PrismExplorer.tsx`）**
   - 使用原生 `useLayoutEffect` + `getBoundingClientRect()` + `element.animate()` 实现 320ms 平滑重排位移，并尊重系统 `prefers-reduced-motion: reduce` 设置。

### 下一步（关卡 9）
- 制作 3 种降级空态卡片、顶部状态徽标与手机端适配打磨。

---

## 2026-11-18（阶段三 · 关卡 9｜3 种优雅降级空态 + 三色状态徽标 + 动画手感精修）

### 今日完成
1. **3 种插画级优雅降级空态卡（`components/PrismDegradedCard.tsx` + `HomeSearchBar.tsx` + `app/prism/[id]/page.tsx`）**
   - 根据 `/api/analyze` 返回的 `error` 与网络状态映射「月亮棱镜（限流/额度耗尽）」「单束微光（不足 3 条回答）」「离线保护（断网/服务不可用与 `!prism` 页面）」3 种暖白 SVG 插画引导卡片，均带 3 道真实知乎样本 0 消耗快捷跳转；空输入与 `INVALID_ZHIHU_LINK` 保留轻量提示条。
2. **顶部三色状态徽标区分（`app/prism/[id]/page.tsx`）**
   - 将原统一绿色徽标升级为：`live` 亮绿点（实时分析）、`degraded_cache` 琥珀黄点（降级缓存 + 复用未耗新额度说明）、`fixture` 知乎蓝点（离线真题样本）。
3. **三棱镜过场与 FLIP 动画手感精修（`PrismRefractionOverlay.tsx`、`app/globals.css`、`PresetCards.tsx`、`HomeSearchBar.tsx`、`PrismExplorer.tsx`）**
   - 取消虚线滚动，改为白光连续射入、玻璃棱镜微光与 8 条实线光谱依次伸展点亮；预置/关键词过场缩短为轻快 **1.5 秒**（0/500/1000/1500ms）；
   - 新晋「契合置顶」卡片在 FLIP 到位后叠加轻柔青绿微光过渡（`prefers-reduced-motion` 下跳过）；`HomeSearchBar.tsx` 优先按父组件传入的真实 `presets` 标题匹配关键词。

### 下一步（关卡 10）
- 手机端全屏单手交互细节打磨与备忘录图片导出验证（11.28 任务）。

---

## 2026-11-18（阶段三 · 深度交互打磨｜紧凑吸顶栏 + 独立大模型自定义处境 + 3 选 1 梯度温和分流）

### 今日完成
1. **滚动收敛紧凑吸顶栏（`components/PrismStickyHeader.tsx` + `app/prism/[id]/page.tsx`）**
   - 使用 `IntersectionObserver` 监听顶部大标题区离开视口后平滑显隐 ~56px 暖白毛玻璃吸顶条（`z-30`），保留返回首页、单行省略标题、查看知乎原问题外链与三色状态徽标，不遮挡底部悬浮条与 `z-50` 抽屉/弹窗。
2. **「我的回答」独立大模型总结与逐卡判别（`app/api/analyze-situation/route.ts` + `components/situation-fallback.ts` + `DimensionSelector.tsx` + `PrismExplorer.tsx` + `PrismMemoModal.tsx`）**
   - 彻底解耦自定义输入与上方预设按钮（填入自定义不点亮任何预设选项、不显示“已匹配”，自动清除该维旧预设；改点预设自动清自定义）；
   - 新建 `POST /api/analyze-situation`（12s 超时、无 JSON Mode 大括号提取修复与最多 1 次重试），若未配置模型或超时/失败则在服务端/前端无感降级为 `mode: "fallback"` 本地整理与语义比对，确保任何环境秒出独立处境总结卡与卡片重排；备忘录同步展示独立总结。
3. **梯度维度扩充 3 选 1 + 温和「边界参考」+ `analyzer` 修复（`data/fixtures/*.json` + `lib/prism-live.ts` + `lib/analyzer.ts` + `ViewpointCard.tsx`）**
   - 为 3 个真题指定梯度维度及通用模板的 `education`/`budget`/`time` 补齐第 3 个真实中间档（`isMiddle: true`），单卡焦点态自动切为 `sm:grid-cols-3`；
   - 选中中间档时，不与两端选项强行折叠冲突，归为温和 `💡 边界参考`（保持中性参考区、不压暗、不折叠）；同步修复 `lib/analyzer.ts` 第 115 行多选项 `topDivergence` 计算 Bug。

### 下一步
- 启动本地开发服务验证 3 项交互升级并检查移动端排版，待确认后提交。

---

## 2026-11-19（阶段三 · Step 1 交互与自定义 AI 总结精准打磨）

### 今日完成
1. **阶段 2 / 3 渐进节奏收口与「随机身份」维度池锁定（`components/prism-constants.ts` + `components/DimensionSelector.tsx` + `components/PrismExplorer.tsx`）**
   - 抽离统一分组辅助函数 `splitDimensionStages`，保留“答完第 1 阶段（核心分歧）自动跳出第 2 阶段（推荐回答）”；移除答完第 2 阶段自动弹出第 3 阶段（补充问题）的逻辑，仅在点击底部的可选提示条「展开补充问题 ↓」或 URL 还原已含阶段 3 答案时显示。
   - 收紧 `PrismExplorer.tsx` 中的 `handleRandomIdentity`，限定仅从阶段 1 + 阶段 2 维度池中随机抽选 2～3 项，避免点「随机身份」突然撑开整排补充问题将 Step 2 观点卡顶出屏幕。
2. **自定义处境极简短句 + `closestOptionValues` 对照 + 卡片三段顺位重构（`app/api/analyze-situation/route.ts` + `components/situation-fallback.ts` + `components/DimensionSelector.tsx`）**
   - `POST /api/analyze-situation` 与本地降级同步接收当前维度 `options` 作为风格模板，输出严格收敛为 8～18 字的客观第一人称短句（超 22 字触发收紧重试，严禁空泛套话）及最多 2 个最接近预设 `value`（白名单过滤去重）。
   - 当某维度存在 `customEntry` 时，维度卡重构为「① 置顶 AI/本地极简总结卡（翠绿突出展示，带查看原输入与清除）→ ② 退居第二顺位的初始预设对照层（按 `closestOptionValues` 依次展示 `最接近`/`较接近` 与其余选项 `opacity-40` 淡化）→ ③ 底部重输框」；Step 2 分流仍严格仅以 `cardJudgments` 为准。
3. **页底 Step 4 收官决策结论模块（`components/PrismConclusionCard.tsx` + `app/api/conclusion/route.ts` + `components/PrismExplorer.tsx`）**
   - 接入 `ConditionRadarChart` 下方：未选处境时展示柔和引导与「回到 Step 1 选处境 ↑」；选中 ≥1 项后 0 延迟渲染三段式结论（① 优先参考方向 / ② 需警惕的“别人的经验” / ③ 拍板前还差一块拼图 + 知乎追问/完整备忘录按钮）与底部合规声明。
   - 新增 `POST /api/conclusion` 按需生成 80～140 字客观综合小结（仅在用户点击触发、处境变更后提示重新生成），未配置或失败时自动无缝回退本地规则整理（标 `本地综合整理`）。
4. **首页搜索舱直接提问匹配知乎问答（`lib/zhihu.ts` + `app/api/search-questions/route.ts` + `components/HomeSearchBar.tsx` + `app/page.tsx`）**
   - 在 `lib/zhihu.ts` 末尾追加导出 `searchZhihuQuestions(query)`，调用官方 `search zhihu` 按 `questionId` 去重清洗标题与 70 字摘录；`POST /api/search-questions` 与 `PRISM_CASES` 交叉比对优先标出 `⚡ 离线真题秒开` 并覆盖限流/离线降级。
   - `HomeSearchBar.tsx` 区分知乎链接直达与自然语言搜索：输入自然语言后滑出 3～5 个知乎候选问答供挑选点击，再走对应轻快/实时三棱镜过场进入地图页。
5. **体验闭环修复与升级（`lib/analyzer.ts` + `lib/prism-live.ts` + `app/api/analyze/route.ts` + `data/fixtures/*.json` + `PrismRefractionOverlay.tsx` + `HomeSearchBar.tsx` + `PresetCards.tsx` + `PrismExplorer.tsx` + `app/prism/[id]/page.tsx` + `app/globals.css`）**
   - 修复候选问答点击后停在原页问题：在 `HomeSearchBar.tsx` 中将 `{notice}` 与 `{degraded}` 移至 `{candidates}` 上方并自动滚动聚焦，同时透传已知 `title`；`buildPrismFixture` 改为单条异常 tag 容错跳过并做空白/标点归一化 `evidence` 比对；`prism-live.ts` 改为成功产出结果才计入日额度（默认上限调整为 `Number(process.env.DAILY_LIVE_LIMIT) || 15`）并打印脱敏诊断日志。
   - 升级三棱镜过场为两阶段动态点亮：`POST /api/analyze` 在请求头带 `Accept: text/event-stream` 或 `?stream=1` 时推送 `stage` / `schema` / `done` / `error` SSE 事件；过场从“阶段 A 骨架微光探索”按实时 `schema` 或 3 份预置真题专属 `dimensionNames` 平滑点亮为“阶段 B 本题专属维度”。
   - 地图页重构为 4 个章节区块（`#prism-block-1..4`），支持柔和边界磁吸（`scroll-snap-type: y proximity`）、`IntersectionObserver` 焦点微缩放切换、区块底部换幕按钮及桌面右侧 1–4 步进指示导航。
6. **三棱镜过场「白光蓄能 → 按题逐条折射点亮」修复与升级（`components/PrismRefractionOverlay.tsx` + `app/globals.css` + `components/HomeSearchBar.tsx` + `components/PresetCards.tsx` + `components/prism-constants.ts` + `components/PrismExplorer.tsx` + `lib/analyzer.ts` + `lib/prism-live.ts` + `app/api/analyze/route.ts`）**
   - 抽离共享维度收敛函数 `resolveActiveDimensionIds`，确保过场展示的 `4～8` 个考虑方面与地图页 Step 1 严格一致；
   - 重构三棱镜暗室过场为两阶段：**阶段 A 白光蓄能等待**（移除 8 条灰白骨架条，改为白光蓄能核心与实时阶段/摘要篇数反馈）→ **阶段 B 按本题实际 `N` 维动态居中排布光线，每 `220ms` 依次射出彩色光线并点亮对应方面胶囊（`1/N` → `N/N`）**，清理了旧 `360ms` 文字变亮延迟与透明度覆盖问题；
   - 在 `HomeSearchBar.tsx` 与 `PresetCards.tsx` 统一接入最小 `320ms` 白光蓄能、`onRevealComplete` 与 `done` 双门控及亮完后 `550ms` 停顿进页逻辑（解决缓存命中或 `schema`/`done` 同批到达被提前截断的问题），保持 `Esc` / 跳过按钮随时响应；
   - 在 `lib/prism-live.ts`、`lib/analyzer.ts` 与 `app/api/analyze/route.ts` 补齐抓完回答即推 `stage(step: 1, answerCount)`、首包 2KB SSE 注释防缓冲与 `Content-Encoding: none`；已完成 `npx tsc --noEmit`（退出码 `0`）、禁词静态审计与用户本地浏览器实测确认。

### 验证快照（2026-11-19）
- `npx tsc --noEmit`：退出码 `0`
- 禁词扫描（`components/`、`lib/`、`app/api/` 修改项）：UI 代码零违规命中
- 浏览器实测：用户已在 `http://localhost:3000` 确认过场“先白光蓄能 → 逐条折射点亮 → 停顿进页”效果并指示文档收尾

---

## 2026-11-20（阶段三 · 首页极简杂志感视觉减法重构）

### 今日完成
1. **顶栏与 Hero 区大留白减负（`app/page.tsx`）**
   - 顶栏左侧仅保留 `<PrismLogo size="md" />` + `观点棱镜 · VIEWPOINT PRISM` 字标，移除下方长副标题；右侧仅保留 `登录知乎 · 我的收藏夹` 与 `<ThemeToggle />`，移除绿色状态胶囊，保持单行通透。
   - Hero 区移除顶部蓝色说明胶囊，扩大上下留白（`pt-14 sm:pt-20`），聚焦大标题 `每条建议都有前提，先看清它适不适合你` 与 1 句轻盈副标题 `不做对错裁判，不替你做决定。输入纠结问题，按你的现实处境折射观点。`。
2. **拆除外层搜索舱套娃与重复文案（`app/page.tsx` + `components/HomeSearchBar.tsx` + `app/globals.css`）**
   - 移除 `app/page.tsx` 外层 `.vp-search-cabin` 白卡容器、顶部 `.vp-spectrum-bar` 粗彩虹条、`⚡ 核心入口 1` 徽章及右上角说明，同时移除 `HomeSearchBar.tsx` 输入框下方的两句重复说明；
   - 将 `<HomeSearchBar />` 内 `<form>` 升级为居中单层聚焦大搜索框（`.vp-search-bar` + 克制 `.vp-ambient-glow` 环境微光），完整保留知乎链接 SSE 分析、自然语言搜候选问答与 `PrismDegradedCard` 降级卡片逻辑。
3. **3 张预置真题卡「默认极简折叠 → 悬停独立展开」与防抖精修（`app/page.tsx` + `components/PresetCards.tsx` + `app/globals.css`）**
   - 区段题头精简为一行引导小字 `或直接体验 3 道真实知乎高赞分歧题`；网格升级为 `grid grid-cols-1 gap-4 md:min-h-[236px] md:grid-cols-3 md:items-start` 并配合 `html { scrollbar-gutter: stable; }`，确保悬停单卡展开时不拉高相邻卡片、不引起全屏滚动条跳动；
   - 默认折叠态仅保留「问题大标题 + 底部 6px 光谱圆点暗号与 `{item.cards.length} 条摘要 →`」两层信息；桌面 `hover` / 键盘 `focus-within` 时浮现顶部 `2px` 光谱发丝微光条，并通过 `.vp-preset-expand`（`grid-template-rows: 0fr → 1fr`）平滑展开核心分歧胶囊、单行精简盲区提示（`未提及：XX、YY等 N 维`）与 `进入观点地图折射 →`。
4. **观点地图页「独立分幕滚轮切块」与「答完核心分歧+推荐回答自动跳 Step 2」（`components/PrismExplorer.tsx` + `components/DimensionSelector.tsx` + `app/globals.css`）**
   - 将 `/prism/[id]` 从纵向四区块长网页重构为**独立分幕舞台模式**：同一时刻仅展示当前激活的 Step 区块，保持其余区块 DOM 挂载以保留子组件输入与 AI 结论状态；
   - 新增全局 `wheel` 与 `PageUp/PageDown` 整块换幕引擎（带 `520ms` 换幕防连跳冷却锁与超屏区块顶/底边界 `180ms` 缓冲）；
   - 在 `DimensionSelector.tsx` 与 `PrismExplorer.tsx` 中：答完「核心分歧」全部维度后自动展开「推荐回答」并展示完成进度（`已答 k/N`）；当「核心分歧 + 推荐回答」全部维度作答完毕后，停顿 **`350ms`** 自动切入 Step 2（用户后续切回 Step 1 微调或展开补充问题时不再重复强跳，点击「重置」后可重新触发）。
5. **Step 2 处境回显、3 步精简、单卡简化多维图与未覆盖维度 AI 补充分析（`app/api/supplement-analysis/route.ts` + `components/CardMiniRadar.tsx` + `components/ViewpointCard.tsx` + `components/PrismExplorer.tsx` + `components/PrismConclusionCard.tsx`）**
   - Step 2 顶部新增紧凑的「你的现实处境：」彩色标签回显栏与 `修改 ↑` 按钮；
   - 移除独立的全局大罗盘分幕，将整页收束为 **3 步（`1 处境 → 2 观点 → 3 结论`）**，原 `PrismConclusionCard` 顺延改标 `Step 3`（继续保留集体盲区与按需综合小结），原 `ConditionRadarChart.tsx` 保留文件不删；
   - 新增 `CardMiniRadar.tsx` 并接入 `ViewpointCard.tsx` 桌面端右栏（移动端上下排布）：每篇回答展示专属的简化 N 维玫瑰扇区图（绿=契合 / 琥珀=冲突 / 虚线=未提及 / 外弧=你已选），自动预选「用户已选但该篇未提及」的维度并支持点击雷达缺口或胶囊增删；
   - 新建只增接口 `POST /api/supplement-analysis`（12s 超时、JSON 容错重试、离线本地降级兜底），点击「✨ AI 补充分析」即可在卡内展开基于公开摘要与用户处境的简短延伸推演，并明确标注“非原答主观点，不做是非裁决”。
6. **实时分析链路抗崩溃与前端降级误报精准修复（`lib/analyzer.ts` + `lib/zhihu.ts` + `components/PrismDegradedCard.tsx` + `components/HomeSearchBar.tsx`）**
   - `lib/analyzer.ts`：定位并修复 DeepSeek 在 `requestLiveSchema` 中偶发将单槽位输出成单对象而非数组导致 `validateLiveSchema` 连续失败的隐患——强化双槽位数组示例与明确重试失败原因透传；移除 `validateLiveSchema` 单槽位失败一票否决（8 槽位中至少 3 个定制成功即可通过，兼容字符串数组/`text`/`name`/包装对象与 20 字截断去重）；增强 `buildPrismFixture` 容错（偶发漏卡自动生成安全降级卡、超长文本平滑截断、决策题显式条件正则过滤后有效卡不足一半时自动放宽保留真实存在于摘要且 `>= 6` 字的已验证标签）。
   - `lib/zhihu.ts`：加固 `requestZhihuData`，非 JSON/HTML 502/504 响应统一转为 `ZhihuUserError`，对 5xx/非 JSON/超时错误（排除 401/429）增加 1 次间隔 `600ms` 的自动重试。
   - `components/PrismDegradedCard.tsx` & `components/HomeSearchBar.tsx`：删除徽标内部代号前缀（`态 A/B/C · `），新增第 4 变体 `analysis_failed`（`临时解析波动`，带 `重新折射本题 ↻` 按钮）；修正错误映射，仅 `MODEL_NOT_CONFIGURED` 与真实断网异常归类 `offline`，`ANALYSIS_UNAVAILABLE` / `SEARCH_UNAVAILABLE` / SSE 异常中断统一映射 `analysis_failed` 并支持一键重跑刚才的提问或候选题。

### 验证快照（2026-11-20）
- `npx tsc --noEmit`：退出码 `0`
- `npm run build`：退出码 `0`（10/10 静态页与全量 API 路由编译通过）
- 实时 SSE 联调（`POST http://localhost:3000/api/analyze?stream=1`，`questionUrl: "https://www.zhihu.com/question/14266763011"`，`title: "大一进实验室有必要吗?"`）：`HTTP 200 text/event-stream`，约 `8.0s` 内依次稳定推送 `stage(0)` → `stage(1, answerCount: 6)` → `schema`（8 维专属定制名称）→ `stage(2)` → `done`（`sourceMode: "live"`、`6` 张观点卡、`5` 卡含有效标签），无 `ANALYSIS_UNAVAILABLE`
- 禁词与内部编号扫描（`components/PrismDegradedCard.tsx`、`components/HomeSearchBar.tsx`、`lib/zhihu.ts`）：UI 文案零违规命中（无“原文”“全文”及“态 A/B/C”）


---

## 2026-11-21（战略转型 · 《破盲 X-Ray · 经验排雷沙盘》基础 3 幕框架与旗舰示范题落地）

### 今日完成
1. **安全物理隔离的前后端契约与 0ms 排雷引擎（`components/xray/xray-types.ts` + `xray-engine.ts` + `xray-flagship-mock.ts`）**
   - 沉淀前后端统一数据结构契约 `XRaySandboxData`（含 4 档人话滑块 `XRaySlider`、知乎节点 `XRayAnswerNode`、站外高权威反证断路器 `CircuitBreakerAlert`、第 1 幕盲选钩子 `XRayHookCard` 与量化盲区 `XRayBlindSpot`），零改动旧 `app/prism/`、`app/favorites/`、`lib/`、`app/api/`、`data/fixtures/` 与 `package.json`。
   - 实现纯前端 0ms 确定性求值引擎 `evaluateForceField`：根据滑块实时判定硬冲突红区 / 契合绿区 X 坐标与执行投入度 Y 坐标，执行 8 轮轻量 2D 碰撞微排斥防遮挡，并自动计算最有价值的临界解锁拐点 `findBestTippingPoint`。
   - 打磨旗舰示范题 `kaoyan_2026`（「毕业后，考研还是直接工作？」）：配置 4 条 4 档人话滑块、8 个高仿真知乎节点（含 2 个 `authorName: null` / `voteupCount: null` 中性合规节点与 2 个 `AuthorityLevel >= 4` 站外权威断路器）、3 张第 1 幕 X 光盲选金句卡（共 9 条联动滑块赌注）及 3 个量化集体盲区象限。
2. **全新品牌、3 幕自由滚动沙盘与极简首页（`components/xray/XRayLogo.tsx` + `XRayHookOverlay.tsx` + `ForceFieldBoard.tsx` + `NodeDetailDrawer.tsx` + `BlindSpotPRPanel.tsx` + `XRaySandbox.tsx` + `app/xray/[id]/page.tsx` + `app/page.tsx` + `app/layout.tsx` + `app/globals.css`）**
   - 全新暖白杂志实验室风首页（兼顾暗夜模式与 `/favorites` 收藏夹入口），单层极简搜索栏提交给出「实时双搜引擎即将接入」轻量提示并直达 `/xray/kaoyan_2026`，下方 4 张争议真题卡（首张旗舰示范标绿可完整体验，另 3 张预告均无死链）。
   - 第 1 幕 `XRayHookOverlay`：支持盲选 → X 光翻转揭露 3 个生死赌注 → 勾选“付不起”当场裂纹排雷并携带滑块条件入场，常驻「跳过直达沙盘 →」与 `Esc` 快捷键，沙盘顶栏可随时「重玩 X 光盲选」。
   - 第 2 幕 `ForceFieldBoard` + `NodeDetailDrawer`：桌面端 HTML GPU `transform`（`360ms` 弹性缓动）坐标胶囊 + SVG 网格与断裂红虚线 + 临界拐点条「一键试滑到该档位 →」；移动端自适应为双区紧凑卡片；点击任意节点呼出右侧详情抽屉展示 `[知乎摘要]`、逐项前提校验、站外权威断路器对比卡、评论风向与原回答外链。
   - 第 3 幕 `BlindSpotPRPanel`：严格遵守「AI 禁言协议」（零 AI 总结/是非裁决），量化呈现集体盲区并复用 `copyTextToClipboard` 提供「复制补充追问带回知乎评论区 ↗」与「复制空白象限作为知乎创作选题 ↗」双手动回流按钮。

### 验证快照（2026-11-21）
- `npx tsc --noEmit`：退出码 `0`
- `npm run build`：退出码 `0`（`/` 4.88 kB、`/xray/[id]` 13.4 kB，旧路由 `/prism/[id]` 与全量 `/api/*` 均保持完整编译通过）
- 引擎实测校验：默认档位 4 绿 / 4 红 + 2 条站外断路器 + 临界拐点「可投入备考周期 → 1年脱产」一键解锁 2 篇（变为 6 绿 / 2 红）；第 1 幕 9 条隐形赌注 100% 触发对应节点硬冲突
- 红线扫描（`components/xray/*`、`app/xray/[id]/page.tsx`、`app/page.tsx`、`app/layout.tsx`）：零命中旧品牌名及“原文/全文”禁词

### 追加整改（2026-11-21 · 真实用户反馈减法重构：左侧可折叠工具栏 + 大白话极简首页 + 沙盘全面去黑话）
1. **Perplexity / Claude 风格可折叠左侧工具栏（`components/xray/AppSidebarShell.tsx`）**
   - 首页默认展开 `220px` 窄栏，`/xray/[id]` 沙盘页默认自动收起为 `60px` 图标轨以把空间留给画布；仅保留 4 个真实可用入口（品牌与折叠、开始排查 `/`、我的知乎收藏夹 `/favorites`、底部登录知乎 `/favorites` 与 `<ThemeToggle />`）；移动端 `< lg` 左上角清爽菜单按钮滑出抽屉；右侧主区彻底移除杂乱顶栏。
2. **3 秒秒懂大白话极简首页与随机浮出搜索框（`app/page.tsx` + `components/xray/HomeHeroSearch.tsx` + `components/xray/xray-flagship-mock.ts`）**
   - 彻底清空英文标语与技术黑话，居中呈现「知乎高赞建议，哪条真适合你？」+ 1 句副标题 + 带 `3.2s` 定时轮换浮出真实问句（`.xray-floating-prompt`）的单层搜索框（空输入点「帮我筛一筛 →」或回车直接按当前浮出问题顺滑跳转，开始打字立即隐退）+ 1 行三步微图解 + 1 张宽幅旗舰主体验卡与下方 3 枚轻巧预告小胶囊；预留 `.xray-home-step-1/2/3/4` 语义动效钩子。
3. **沙盘页克制去黑话与删光自吹自擂（`XRaySandbox.tsx` + `XRayHookOverlay.tsx` + `ForceFieldBoard.tsx` + `BlindSpotPRPanel.tsx` + `NodeDetailDrawer.tsx`）**
   - 保留原有 3 幕布局与交互骨架不变，彻底移除 `ACT 01/02/03`、`BLIND PICK`、`0ms 本地确定性排雷`、黑底 `AI 禁言协议` 横幅、“断路器 / 临界拐点 / 跨界解锁 / 生死前提赌注”等全部术语；盲区每卡精简为 1 主按钮 + 1 轻文字链，页底仅留一行安静小灰字说明边界。
- **二次验证快照**：`npx tsc --noEmit` 退出码 `0`；`npm run build` 退出码 `0`（`/` `1.82 kB`、`/xray/[id]` `10.6 kB`）；合规禁词与黑话清理静态扫描均零命中。

### 追加升级（2026-11-21 · 立场天平条 + 双向区间/集合匹配 + 滑块与多选分类混排打通）
1. **立场体系与顶部绿区实时统计天平条（`xray-types.ts` + `xray-engine.ts` + `ForceFieldBoard.tsx` + `NodeDetailDrawer.tsx`）**
   - 新增 `XRayStanceOption`（`positive` 蓝 / `caution` 琥珀 / `neutral` 石板灰，彻底与红/绿棋盘色系隔离）、`XRaySandboxData.stances?` 与 `XRayAnswerNode.stanceId?`；
   - 棋盘正上方新增纯前端 0ms 统计天平条（展示 `符合你当前情况的 X 篇里：…` 及比例色条，绿区为 0 篇时温和提示放宽条件），棋盘胶囊、条件对照表与右侧抽屉同步展示对应立场微标。
2. **区间/集合匹配 `allowedLevels` 与双向临界拐点（`xray-engine.ts` + `xray-flagship-mock.ts`）**
   - 彻底解除旧版 `current >= minLevel` 单向锁死：支持正向 `[2,3]`、反向劝退 `[0,1]` 与离散集合 `[0,2]`，旧数据无 `allowedLevels` 时自动向后兼容降级为 `[minLevel..3]`；
   - `kind: "choice"` 多选分类在用户未勾选（`[]`）时视为不限直接放行，勾选 ≥1 项时取交集判定；临界提示条升级支持滑块双向调节与勾选新目的（如「如果你也考虑『先工作留退路』，会多出 1 条适合你的建议」）。
3. **底部 4 格混排「程度滑块 + 多选分类胶囊」与实时引擎同步升级（`ForceFieldBoard.tsx` + `XRaySandbox.tsx` + `XRayHookOverlay.tsx` + `lib/xray-live.ts`）**
   - 旗舰题 `kaoyan_2026` 补齐 3 立场、1 组 4 选多选「当前核心诉求」与反向区间劝退节点；底部 4 格对 `choice` 渲染 4 枚无轨道可多选胶囊；
   - `lib/xray-live.ts` 升级模型系统提示词与 `buildXRaySandbox` 兼容解析 `stances`、`stanceId`、`kind`、`allowedLevels`（严守逐字 `evidence`、`>=6` 独立来源、不编造元信息红线），全局缓存升级至 `xrayLiveCacheV4` / `xrayLivePendingV4`。
- **三次验证快照**：`npx tsc --noEmit` 退出码 `0`；`npm run build` 退出码 `0`（11/11 静态页与全量 API 路由通过）；引擎实测覆盖默认档、急需工作反向命中、考研高配正向命中、多选拐点、9 条盲选赌注与旧 `minLevel` 兼容均 100% 通过；合规禁词扫描零命中。


---

## 2026-11-22（可用性、暗夜模式、四象限防重叠与真实知乎样本精修）

### 今日完成
1. **0 阻断直达沙盘与紧凑吸顶标题栏（`components/xray/XRaySandbox.tsx` + 删除 `XRayHookOverlay.tsx`）**
   - 彻底移除盲选浮层及「重测盲选」按钮并删除无引用的 `XRayHookOverlay.tsx`；顶部信息头升级为 `sticky top-[52px] z-20 lg:top-0 lg:z-30` 毛玻璃吸顶栏，内置「← 返回首页」、紧凑主标题与「查看知乎来源 ↗」。
2. **四象限沙盘与同侧多卡 0 重叠兜底（`components/xray/ForceFieldBoard.tsx` + `xray-engine.ts`）**
   - 顶部升级为三段坐标图例，画布增至 `h-[560px]` / `min-w-[820px]`、卡片定宽 `w-[202px]` + `line-clamp-2`，四角铺设低干扰四象限水印，红卡断裂虚线改为仅悬停或选中时显示；
   - `evaluateForceField` 碰撞排斥升级至 `minDx=24.5 / minDy=19.5`（24 轮）并加入单侧 `>=4` 卡双列交错安全槽位兜底（左 `x=14.5/37.5`、右 `x=62.5/85.5`，纵坐标 `13%~87%`），实测 8 卡全挤左侧 `0` 重叠、`0` 越线、`0` 截断。
3. **暗夜模式对比度彻底补齐（`app/globals.css` + `ForceFieldBoard.tsx`）**
   - 补齐 `html[data-theme="dark"]` 下浅底透明变体、中性立场天平/胶囊（`text-slate-700`/`bg-slate-100`/`bg-slate-500`）、吸顶毛玻璃栏、四象限水印及底部控制卡/未选中按钮（`#0f172a` 卡片底 + `#1e293b` / `#cbd5e1` 未选按钮）明暗层次。
4. **旗舰题替换 100% 真实知乎数据 + 首页热门胶囊直连实时分析（`components/xray/xray-flagship-mock.ts` + `app/page.tsx`）**
   - 调用现有实时管线固化「毕业后，考研还是直接工作？」6 条真实知乎公开回答摘要（含真实作者、赞数、原回答链接、3 立场、3 滑块+1 多选与 3 条盲区），替换原假设数据；首页 3 枚胶囊改为「试试热门纠结：」并直连 `/xray/search?q=...`。

### 验证快照（2026-11-22）
- `npx tsc --noEmit`：退出码 `0`
- `npm run build`：退出码 `0`（11/11 静态页与全量 API 路由通过）
- 边界与合规自检：8 卡全挤左侧 `overlaps: 0 / crossed: 0 / clipped: 0`；UI 合规禁词与 `XRayHookOverlay` 残留扫描零命中


---

## 2026-11-23（工作区保守安全清扫）

### 今日完成
- 清理 4 个零引用旧前端组件：`components/ConditionRadarChart.tsx`、`components/HomeSearchBar.tsx`、`components/PresetCards.tsx`、`components/PrismRefractionOverlay.tsx`。
- 清理 4 个旧吉祥物闲置素材与空目录：`outputs/`（2 张草图）、`public/mascot.svg`、`public/mascot-32.svg`。
- 清理 2 个本机未入库冗余文件：`_research/zhihu-cli-skill.zip`、`tsconfig.tsbuildinfo`（保留 `_research/skill/zhihu/` 与 `.next/`，未动队友后端与 `/favorites` 关联的 `/prism` 链路）。

### 验证快照（2026-11-23）
- `npx tsc --noEmit --incremental false`：退出码 `0`
- `npm run build`：退出码 `0`（11/11 静态页与全量 API 路由构建通过）

### 追加升级（2026-11-23 · 全站中英深度双语支持与左下角语言切换器）
1. **零依赖双语上下文与左下角语言切换器（`components/i18n.tsx` + `app/layout.tsx` + `components/xray/AppSidebarShell.tsx` + `components/ThemeToggle.tsx` + `components/ZhihuFavorites.tsx`）**
   - 新增 `LanguageProvider`、`useLocale` 与 `<LanguageToggle />`（持久化至 `localStorage["xray-locale"]`，同步 `<html lang>` 并内置首屏无闪烁初始化脚本）；英文品牌名为 `BlindSpot X-Ray`。
   - 切换器置于左侧栏左下角（紧挨暗夜/暖白切换）：展开 `220px` 与移动端抽屉显示「🌐 中文 / EN」分段胶囊，收起 `60px` 图标轨时自动收敛为紧凑 `EN / 中` 按钮；`/favorites` 页面左下角固定浮置同款切换器。
2. **前端全界面与 0ms 引擎双语化（`app/page.tsx` + `HomeHeroSearch.tsx` + `XRaySandbox.tsx` + `ForceFieldBoard.tsx` + `NodeDetailDrawer.tsx` + `BlindSpotPRPanel.tsx` + `LiveXRaySandbox.tsx` + `DecisionQuestionDialog.tsx` + `app/xray/[id]/page.tsx` + `xray-engine.ts` + `xray-flagship-mock.ts` + `xray-types.ts`）**
   - 首页、四象限画布、立场天平条、条件对照表、滑块/多选面板、详情抽屉（保留真实 `[Zhihu Summary]` 与 `Original Chinese Zhihu excerpt` 溯源标注）、盲区核对与实时搜索页全面支持中英瞬切；旗舰示范题 `kaoyan_2026` 提供 0ms 英文对照数据。
3. **后端深度双语实时分析（`app/api/xray/analyze/route.ts` + `lib/xray-live.ts` + `lib/xray-question-intent.ts`）**
   - 新增可选 `locale: "zh" | "en"` 参数（默认 `"zh"` 100% 向后兼容），缓存按 `locale:query` 隔离；英文模式下模型同步输出英文 `titleEn / stances / sliders / displayClaim` 与英文盲区文案，同时继续严格校验 `shortClaim` 与 `evidence` 逐字出自知乎摘要；`LiveXRaySandbox` 切换语言时自动按新 `locale` 刷新（命中缓存后二切 0ms 秒开）。
- **二次验证快照**：`npx tsc --noEmit --incremental false` 退出码 `0`；`verify-xray-live.cjs`、`verify-xray-question-intent.cjs`、`verify-xray-sources.cjs` 全部 `PASS`；`npm run build` 退出码 `0`（11/11 静态页与全量 API 通过）；禁词扫描零命中。

### 追加升级（2026-11-23 · 左侧栏「最近排查」本地档案夹 + 条件现场秒还原 + 实时搜索 0 秒回看）
1. **纯前端本地档案存储引擎（`components/xray/xray-archive-store.ts`）**
   - 固定存储 Key `"xray_archives_v1"`，提供 `readXRayArchives`、`findArchiveByTarget`、`upsertXRayArchive`、`removeXRayArchive`、`clearXRayArchives`、`buildConditionSummary` 与 `sanitizeSelectionsForSliders`；去重置顶最多保留 8 条记录，仅对最近 4 条实时题保留 `cachedData`（预置题不存以省空间，配额不足自动降级剥离 `cachedData`），每次变更派发 `"xray-archives-updated"` 事件同页实时同步。
2. **沙盘入档、条件秒还原与实时搜索 0 秒秒开（`XRaySandbox.tsx` + `LiveXRaySandbox.tsx`）**
   - `XRaySandbox` 挂载先读本地档案秒还原上次滑块/多选状态，入档后拖动滑块/多选/重置 220ms 防抖同步左侧栏；`LiveXRaySandbox` 首次进入优先命中本地 `cachedData` 0 秒直开并在吸顶栏展示 `⚡ 已恢复上次排查` + `重新实时分析 ↻`（同步英文 `⚡ Restored from local history` + `Re-analyze ↻`）。
3. **左侧栏「最近排查 / Recent Checks」UI 与暗夜适配（`AppSidebarShell.tsx` + `app/globals.css`）**
   - 展开态中段渲染纵向可滚档案列表（最多 6 条，含选中蓝条、悬停 `×` 删除、清空按钮、`可以看 X · 别照抄 Y` 与处境快照）及首次空态虚线卡；60px 窄轨态新增带数字角标的时钟图标按钮点击即展开；补齐 `.xray-archive-card` / 选中态 / 空态虚线框暗夜模式配色。
- **三次验证快照**：`npx tsc --noEmit --incremental false` 退出码 `0`；`verify-xray-live.cjs` `PASS`；本地档案引擎单测（上限 8 条 / 实时缓存 4 条 / 还原清洗 / 删除清空 / 事件派发）全部通过；`npm run build` 退出码 `0`（11/11 静态页与全量 API 路由通过）。

### 追加升级（2026-11-23 · 条件对照表矩阵化重构 + 刘看山全链路挂载 + 鼠标坐标变量采集 + 紧凑扫描加载卡）
1. **条件对照表矩阵化重构与沙盘微缩看山（`components/xray/ForceFieldBoard.tsx`）**
   - 将 `view === "table"` 重构为可视化打勾/打叉矩阵表：表头展示「核心观点 / 答主」「当前结论」、动态 N 个条件短名与蓝色 `当前：...` 档位提示、「摘要依据」；数据行按 `[...fitNodes, ...conflictNodes]` 排序，以超短胶囊展示 `— 不限` / `✓ 满足`（附简短档位） / `✕ 需XX+` / `✕ 限XX内`（`title` 保留完整条件描述），并在顶部条件风向结论条左侧嵌入 `<KanshanXRaySpot mode="mini" />`。
2. **刘看山 3 形态扩展与首页搜索框鼠标坐标采集（`components/xray/KanshanXRaySpot.tsx` + `components/xray/HomeHeroSearch.tsx`）**
   - `KanshanXRaySpot` 扩展 `mode?: "peek" | "scanning" | "mini"` 与 `className`，接入 `useLocale()` 双语气泡、`useId()` 隔离 SVG 渐变 ID 及 `.xray-kanshan-head` / `.xray-kanshan-eyes` / `.xray-kanshan-visor` 语义钩子；
   - `HomeHeroSearch` 外层增加 `xray-search-stage relative`，在 `<form>` 上通过 `requestAnimationFrame` 直接写 DOM CSS 变量 `--mouse-x-px` / `--mouse-norm-x` / `--mouse-norm-y` / `--mouse-active`（零 React 重渲染），内嵌 `.xray-cursor-beam` 顶边追光轨道并在上沿偏右挂载 `<KanshanXRaySpot mode="peek" />`。
3. **实时生成等待页紧凑看山扫描卡（`components/xray/LiveXRaySandbox.tsx`）**
   - 保持紧凑尺寸，左侧接入 `<KanshanXRaySpot mode="scanning" />`，右侧按 `elapsed`（`< 3s` / `3–6s` / `>= 7s`）切换 3 段双语状态文案并展示 `{elapsed}s` 计时胶囊，底部新增 `.xray-loading-track` + `.xray-loading-shimmer-bar` 流光进度条容器。
- **四次验证快照**：`npx tsc --noEmit --incremental false` 退出码 `0`；`npm run build` 退出码 `0`（`/` `3.46 kB`、`/xray/[id]` `1.11 kB`、`/xray/search` `4.1 kB`，11/11 静态页与全量 API 通过）；禁词扫描零命中，未改动 `app/globals.css` 及任何后端文件。

### Bug 修复（2026-11-23 · 修复实时搜索沙盘切换中英文触发重跑 LLM 与滑块/分流乱跳）
1. **彻底解耦 `locale` 与实时请求（`components/xray/LiveXRaySandbox.tsx`）**
   - 引入 `localeRef` 仅在实际发起 `/api/xray/analyze` 时读取当前语言，将错误态改为结构化对象按渲染期 `isEn` 翻译，`useEffect` 依赖收敛为 `[query, normalizedQuery, attempt]`；
   - 移除本地缓存命中的 `localeMatches` 语言拦截，同一 `normalizedQuery` 在任意界面语言下 `attempt === 0` 一律 0 秒直接复用 `cachedData`；
   - 将 `<XRaySandbox>` 的 `key` 稳定为 `` `${data.id}:${attempt}` ``，切语言时实例不卸载、不重置滑块/抽屉/红绿分流。
2. **动态本地化吸顶副标题与档案缓存保护（`components/xray/XRaySandbox.tsx` + `components/xray/xray-archive-store.ts`）**
   - 实时搜索题吸顶栏副标题改为按 `isEn` 与 `activeData.nodes.length` 动态渲染（预置题 `kaoyan_2026` 继续沿用 `activeData.sampleLabel`）；清理 `cachedLocale` 覆写，并在 `upsertXRayArchive` 中保护已有 `cachedData` 不被意外丢弃。
- **五次验证快照**：`npx tsc --noEmit --incremental false` 退出码 `0`；`npm run build` 退出码 `0`（11/11 静态页与全量 API 通过）；浏览器实测（`http://localhost:3099`）实时题 `/xray/search?q=大一要不要进实验室？` 反复切换 `EN ↔ 中` 4 次及 EN 态整页刷新均发出 **0** 次 `/api/xray/analyze` 请求，4 个维度档位与 `3/5` 分流条数 100% 稳定，预置题 `/xray/kaoyan_2026` 切语言后 `3/3` 分流与「部分要求硕士 ↔ Some prefer Master's」完全一致。

### 追加精修（2026-11-23 · 右侧详情抽屉信息降噪、条件对照前置与荧光笔高亮折叠）
1. **顶栏瘦身与第一屏重排（`components/xray/NodeDetailDrawer.tsx`）**
   - 顶栏标题增加 `line-clamp-2`，`authorBadgeText` 改为作者名旁极轻内联小徽章；保留 `circuitBreaker`（如有）置顶，将 **「为什么适合 / 不适合你」** 条件对照卡提至第一屏最核心位（冲突项置前，展示维度名 + 胶囊、`你的 vs 要求` 左右对照及左竖线轻引用），彻底移除 `平台来源等级 X/4`、重复 `知乎回答/知乎文章` 小灰块与 `原始标题`。
2. **`[知乎摘要]` 纯 React 荧光笔高亮 + 智能默认折叠 + 暗夜适配（`NodeDetailDrawer.tsx` + `app/globals.css`）**
   - 新增纯函数 `buildHighlightedSummarySegments`（冲突优先合并去重叠，纯 React `<mark>` 数组渲染 `.xray-mark-fit` / `.xray-mark-conflict`，零 `dangerouslySetInnerHTML`）；标题栏展示色标说明；
   - `summary.length > 140` 默认折叠并在切换节点时重置：首处高亮在前 120 字内走 `max-h-[128px]` + `.xray-summary-fade` 渐隐遮罩，在 120 字后则自动截取围绕首处高亮的上下文切片，支持「展开完整摘要（共 N 字） ∨ / 收起摘要 ∧」切换；`app/globals.css` 补齐暗夜模式荧光色与渐隐遮罩配色。
- **六次验证快照**：`npx tsc --noEmit --incremental false` 退出码 `0`；`npm run build` 退出码 `0`（11/11 静态页与全量 API 通过）；浏览器亮/暗双模式实测 `一头想飞的猪`（558 字上下文切片）、`MY麦子`（515 字绿标 + 切卡重置折叠）与 `侃大山`（970 字红标 + 底部渐隐遮罩）均第一屏直出条件对照、高亮清晰且零冗余元信息。

### 核心升级（2026-11-23 · 同题多入口 100% 一致 + 三类题型自适应结论引擎）
1. **首页试看与手动搜索同题完全对齐（`xray-flagship-mock.ts` + `HomeHeroSearch.tsx` + `app/xray/search/page.tsx` + `LiveXRaySandbox.tsx` + `XRaySandbox.tsx`）**
   - 新增 `matchPresetSandboxRoute(rawQuery)`（`NFKC` + 去标点空白 + 小写匹配同义问句、URL 与知乎问题 ID → `/xray/kaoyan_2026`），统一中英文首页浮出问句与热门胶囊路由（`health` 对齐「长期熬夜有什么补救方法？」）；
   - `HomeHeroSearch` 空输入直跳 `activePrompt.targetHref`、手打先命中预设路由；`LiveXRaySandbox` 支持 `fresh=1` 强制重搜（非 `fresh` 命中预设自动 `router.replace` 对齐），预置真题 `kaoyan_2026` 吸顶栏新增「重新实时分析 ↻」一键触发 `&fresh=1`。
2. **三类题型自适应结论引擎与 6 色多方案色板（`lib/xray-live.ts` + `xray-types.ts` + `xray-engine.ts` + `ForceFieldBoard.tsx` + `NodeDetailDrawer.tsx` + `app/globals.css`）**
   - 扩展 `XRayQuestionMode`（`binary` / `multi_option` / `open_tips`）与 8 种 `StanceTone`；`lib/xray-live.ts` 升级缓存至 `xrayLiveCacheV5` / `xrayLivePendingV5`，更新系统提示词与 `parseStances`（上限 6 项 + 防全灰多色兜底，保持逐字 `evidence` 核验不变）；
   - `buildConditionVerdictSummary` 在 `multi_option` 下支持单一命中、唯一领先附其余候选、及 2–N 套方案并列结论；`ForceFieldBoard` / `NodeDetailDrawer` / `app/globals.css` 同步升级 6 色避红绿高区分度色板（含暗夜适配）、`绿区具体方案分布` 与 `0 篇` 淡化后置。
- **七次验证快照**：`npx tsc --noEmit --incremental false` 退出码 `0`；`node scripts/verify-xray-live.cjs` `PASS`；`npm run build` 退出码 `0`（11/11 静态页与全量 API 通过）；3 场景端到端实测（`http://localhost:3097`）全部通过：旗舰题 4 路径 100% 进 `/xray/kaoyan_2026` 且 `&fresh=1` 正常触发重搜；「小团队该选哪套 AI 编程工具？」实时产出 5 个具体方案（`Trae`/`Cursor`/`Claude Code`/`GitHub Copilot`/`多工具混用`）与多色分布条，调滑块实时从 `Trae(3)+Cursor(1)` 切换为 3 方案并列；「长期熬夜有什么补救方法？」正常呈现 `open_tips` 中性可借鉴计数。

---

## 2026-11-25（精细交互与信息表达 4 项升级）

### 今日完成
1. **总体偏向进度条固定排布（`xray-engine.ts` + `ForceFieldBoard.tsx` + `XRaySandbox.tsx` + `app/globals.css`）**
   - `evaluateForceField` 锁定 `stanceSummary` 输出顺序：二元取舍题严格按 `positive`（左蓝）→ `neutral`（中灰）→ `caution`（右棕）固定排序，多方案题保持 `stances` 原始定义顺序；`buildConditionVerdictSummary` 改为基于排序副本 `rankedStances` 判定领先与打平，同步修复 `XRaySandbox.tsx` 写入本地档案时选取 `fitCount` 最大项作为 `topStance`。
   - 二元题天平保留全部 `stanceSummary` 进度条 DOM 节点（不剔除 `fitCount === 0` 项）实现平滑推拉拔河；`multi_option` 升级为自适应换行的紧凑方案胶囊排（`.xray-option-chip` + 底部 `.xray-option-track` 占比微条，`fitCount === 0` 原位保留 `opacity-45` 淡灰态并补全暗夜适配）。
2. **全页温和精简文字与信息量（`ForceFieldBoard.tsx` + `xray-engine.ts` + `XRaySandbox.tsx` + `BlindSpotPRPanel.tsx` + `xray-flagship-mock.ts` + `lib/xray-live.ts`）**
   - 移除沙盘顶部重复大标题区、结论卡右上角徽章/进度条右标及切换栏提示语，把 `可以看 / 别照抄 / ⚠ 信息有更新` 移至视图切换栏右侧；极致压缩结论句、`findBestTippingPoint` 提示、`★ 最贴近` 行、沙盘顶栏/四角水印、吸顶栏副标题与页脚声明，删去 `range` 重复蓝字当前值与 `choice` 冗余副行；`BlindSpotPRPanel` 新增 `formatCompactSpotDetail` 兼容压缩历史缓存长句，并同步精简旗舰题与实时管线盲区 `detail`。
3. **多选题操作分层真实反馈（`xray-engine.ts` + `ForceFieldBoard.tsx` + `app/globals.css`）**
   - `computeRequirementMargin` 对已勾选并命中的 `choice` 条件返回 `1.65`（未勾选放行返回 `0.45`），让直接命中的绿区卡片适度右移；
   - 新增 `choicePulse`（560ms 自动清除，rAF 重播）驱动内层 `<div>` 的三层差异化微动效（直接命中 `.xray-choice-hit-pulse` + `.xray-choice-hit-ring` / 被挡掉 `.xray-choice-block-shake` + `.xray-choice-block-ring` / 未设限 `.xray-choice-idle-breath`，严守外层 `<button>` `translate3d` 定位不被覆盖）；绿区命中卡片底部常驻 `.xray-choice-match-tag`，多选卡右上角实时显示 `命中 X · 挡掉 Y / Z 条未限`。
4. **核心观点绿标准确度治本与简化回答摘要（`xray-types.ts` + `lib/xray-live.ts` + `xray-flagship-mock.ts` + `NodeDetailDrawer.tsx` + `app/globals.css`）**
   - `XRayAnswerNode` 新增可选字段 `keyPoints?: string[]`；`lib/xray-live.ts`（跨界授权修改，需同步队友 `frap`）将全局缓存升级至 `xrayLiveCacheV6` / `xrayLivePendingV6`，在 `modelAnalysis` 提示词与 `buildXRaySandbox` 中提取最多 2 句逐字出自 `summary` 的核心主张/实操结论（严格校验 `answer.summary.includes(cleaned)`）；为旗舰 `kaoyan_2026` 6 篇真实知乎节点补齐逐字核验的 `keyPoints`。
   - `NodeDetailDrawer.tsx` 新增 `expandRangeToSentence` 与 `mergeTextRanges`，重构 `buildHighlightedSummarySegments` 将绿标正名为「核心观点」（优先 `keyPoints` → 扩句 `shortClaim` → 扩句 `passed evidence`），红标专用于「冲突前提」（优先级高于绿标）；长摘要（`> 120` 字）默认呈现 1–3 句完整原句「核心摘录」（`.xray-drawer-excerpt`），底部保留「展开完整摘要（共 N 字） ∨ / 收起摘要 ∧」切换。

### 验证快照（2026-11-25）
- `npx tsc --noEmit --incremental false`：退出码 `0`
- `node scripts/verify-xray-live.cjs`：退出码 `0`（`PASS`）
- 不变量校验（`keyPoints` 逐字核验 + 256 组二元组合立场锁序 + 多方案顺序）：退出码 `0`（`INVARIANT_PASS`）
- `npm run build`：退出码 `0`（11/11 静态页与全量 API 路由编译通过）
- 合规禁词静态扫描（9 个白名单改动文件）：`COMPLIANCE_PASS`（零命中禁词与 `dangerouslySetInnerHTML`）

### 追加升级（2026-11-25 · 站外硬实证对账镜 Cross-Source Fact Bench）
1. **官方 `global_search` 双通道封装与时间戳诚实解析（`lib/zhihu.ts` + `lib/xray-live.ts`）**
   - `lib/zhihu.ts` 新增 `parseZhihuTimestamp`（合法范围 `1262304000..4102444800`，非法或缺失返回 `null`，绝不伪造年份），`ZhihuAnswer` 增设可选 `editTime` 并在 `mergeZhihuAnswers` / `searchZhihuSummaries` / `lib/xray-live.ts` 顺带透传；
   - `fetchItems` 扩展支持 `search global`（HTTP `content/global_search` + CLI 双通道），新增导出 `GlobalSearchEvidence`、`filterGlobalAuthoritativeItems` 与 `searchGlobalAuthoritative`，在代码层强制仅保留 `https:`、排除 `zhihu.com` 及其子域名与低质自媒体黑名单、且权威等级 L3–L5 的摘要（最多 10 条）。
2. **独立隔离对账引擎与安全接口（`lib/xray-fact-bench.ts` + `app/api/xray/fact-bench/route.ts`）**
   - 新建 `lib/xray-fact-bench.ts`：30 分钟进程内缓存（`xrayFactBenchCacheV1`）+ 并发去重、双路并行检索（科学/学术镜 + 政策/统计镜）、0 命中短路门禁（0 次调 LLM）、单轮防注入轻量 LLM 对账（仅使用既定 `LLM_*` 配置，未配置或波动降级为 `sources_only`）以及确定性生成 `nodeAlerts`（100% 源自真实 `GlobalSearchEvidence`，优先保留 `context_shift`）。
   - 新建 `app/api/xray/fact-bench/route.ts`：复刻 `analyze` 路由同源 `Origin`、JSON `Content-Type`、24000 字符体积上限与 `private, no-store` 防护。
3. **第 3 Tab「站外实证对账」UI、自动回挂与暗夜适配（`xray-types.ts` + `xray-engine.ts` + `XRaySandbox.tsx` + `ForceFieldBoard.tsx` + `NodeDetailDrawer.tsx` + `FactBenchPanel.tsx` + `app/globals.css`）**
   - 扩展 `CircuitBreakerAlert.kind`（`context_shift | corroborated`）与 `FactBench*` 类型；`pickAnchorFitNode` 仅在非 `corroborated` 时排后；
   - `XRaySandbox.tsx` 维护会话级 `sessionFactBenchCache`（`localeRef` 解耦，切中英文绝不重跑请求），将 `nodeAlerts` 自动合入 `enrichedNodes` 并驱动 `ForceFieldBoard` 与 `NodeDetailDrawer` 双态区分（蓝 `✓ 站外有佐证` / 琥珀 `⚠ 站外有变化`，无年份隐藏年份标签）；
   - 新建 `FactBenchPanel.tsx` 完整落地 `loading / ready / no_authoritative_sources / sources_only / error` 五态双栏对照视图（含一键复制核对追问与可折叠站外来源明细），并在 `app/globals.css` 末尾追加第 16 节暗夜适配；新建 `scripts/verify-fact-bench.cjs` 完成离线全链路回归校验。

### 追加迭代（2026-11-25 · 单卡内嵌站外实证对账：全静默后台逐卡全覆盖 + 抽屉智能顺位 + 双层缓存与旗舰离线兜底）
1. **逐卡全覆盖后端协议（`xray-types.ts` + `lib/xray-fact-bench.ts`）**
   - 新增 `NodeFactBenchEntry` 与 `FactBenchResult.nodeBenchById`；`lib/xray-fact-bench.ts` 缓存升级至 `V2`，将单轮模型输出升级为按输入 `nodes[].id` 逐卡对账的 `nodeChecks`（遗漏节点服务端自动补 `no_hard_evidence`），同步生成 `nodeAlerts` 与兼容 `items`。
2. **主界面回归双 Tab + 全静默后台检索 + 抽屉内嵌智能顺位（`XRaySandbox.tsx` + `ForceFieldBoard.tsx` + `FactBenchPanel.tsx` + `NodeDetailDrawer.tsx`）**
   - 移除 `ForceFieldBoard` 第 3 Tab「站外实证对账」，恢复清爽的「沙盘图 | 条件对照表」双 Tab 与底部 4 格滑块常驻；主界面全静默不显加载提示，算完后仅对命中卡浮现蓝/琥珀角标。
   - `FactBenchPanel.tsx` 重构为抽屉内嵌组件 `NodeFactBenchSection`（正常态无「重新核对」按钮，仅 `error` 态提供重试）；`NodeDetailDrawer.tsx` 实现智能顺位：`context_shift` 置顶提醒，其余态紧跟「为什么适合/不适合你」下方、`[知乎摘要]` 上方呈现。
3. **双层缓存与旗舰题真实离线兜底（`XRaySandbox.tsx` + `xray-flagship-mock.ts` + `scripts/verify-fact-bench.cjs`）**
   - `XRaySandbox.tsx` 接入内存 + `localStorage["xray_fact_bench_v1"]`（24h TTL / 6 题上限）双层缓存，进沙盘页全静默后台触发、切中英文 0 请求；
   - `xray-flagship-mock.ts` 固化基于 `zhihu-cli search global` 真实抓取的 3 条 L3–L4 站外来源（`www.nfnews.com`、`news.qq.com`、`kaoyan.xdf.cn`）及 `kaoyan_2026` 6 篇节点的双语离线兜底对账（断网/限流时自动无缝接管），`verify-fact-bench.cjs` 扩展逐卡全覆盖与逐字引文校验全部 `PASS`。

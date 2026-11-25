# 《破盲 X-Ray · BlindSpot X-Ray》前端实施交接文档

> **交接时间**：2026-11-23 22:07（CST）｜**最近同步更新**：2026-11-25 23:14（CST）  
> **适用对象**：接棒后续前端开发的实施 Agent  
> **合规说明**：本文档仅包含代码结构、接口契约与工作区状态，不含任何密钥或环境变量值。

---

## 1. 项目现状与验证基线

- **产品定位**：《破盲 X-Ray（BlindSpot X-Ray）》，知乎黑客松 S3 赛道一作品（12.07 前仓库保持 Private）。核心链路为：**输入知乎纠结问题 / 链接 → 后端检索知乎公开摘要并抽取 4 维贴题条件与逐字引文 → 前端 0ms 确定性条件分流 + 四象限二维沙盘 + 打勾/打叉可视化矩阵表 + 集体盲区手动回流**。
- **产品边界**：严守「无 AI 裁决、不替用户做决定」，UI 一律标注 `[知乎摘要]` / 公开摘要，严禁出现「原文 / 全文」字样，严禁伪造作者名、赞同数或知乎链接。
- **当前验证基线（均已实测）**：

| 检查项 | 命令 | 退出码 | 关键结果 |
| --- | --- | --- | --- |
| TypeScript 类型检查（本次交接实时运行） | `npx tsc --noEmit --incremental false` | `0` | 零类型报错 |
| 最近一次生产构建 | `npm run build` | `0` | `11/11` 静态页与全量 API 路由编译通过（`/` `3.48 kB`、`/xray/[id]` `1.11 kB`、`/xray/search` `4.27 kB`） |
| 队友后端核心回归脚本 | `node scripts/verify-xray-live.cjs` | `0` | `PASS`（含同题缓存、逐字 `evidence`、来源去重、`HomeHeroSearch` 路由检查） |

---

## 2. 核心文件地图

### 2.1 `app/` 路由与全局样式

| 路径 | 一句话职责 | 关键 Props / 导出 / 说明 |
| --- | --- | --- |
| `app/layout.tsx` | 根布局与防闪烁初始化 | 注入首屏 `INIT_SCRIPT`（同步 `localStorage["vp-theme"]` → `data-theme="dark"` 与 `localStorage["xray-locale"]` → `data-locale="en"`），包裹 `<LanguageProvider>`。 |
| `app/page.tsx` | 极简大白话首页（中英双语） | 组合 `AppSidebarShell(defaultCollapsed={false})`、`HomeHeroSearch`、三步微图解、宽幅旗舰体验卡（`HOME_FLAGSHIP_CARD`）与 3 枚热门纠结胶囊（`HOME_PREVIEW_PILLS`）。**不含任何迷你沙盘**。 |
| `app/xray/[id]/page.tsx` | 预置真题沙盘页 | 调用 `getXRaySandboxById(params.id)` 渲染 `<XRaySandbox data={data} />`；未知 `id` 展示中英双语友好兜底页。 |
| `app/xray/search/page.tsx` | 实时搜索沙盘入口页 | 解析 `searchParams.q` 与 `fresh = searchParams.fresh === "1"`，渲染 `<LiveXRaySandbox key={`${query}:${fresh ? "1" : "0"}`} query={query} fresh={fresh} />`。 |
| `app/favorites/page.tsx` | 知乎 OAuth 收藏夹页 | 挂载 `ZhihuFavorites`（已支持左下角双语切换与关联 `/prism` 历史链路，勿误删）。 |
| `app/prism/[id]/page.tsx` | v1 旧版观点地图页 | `/favorites` 仍有引用，保留不删。 |
| `app/globals.css` | 全局主题、暗夜模式与动效层 | 第 10–14 节包含 `html[data-theme="dark"]` 全量 X-Ray 暗夜覆写、档案卡暗夜态、刘看山 6 层 3D 鼠标视差与追光动画、抽屉荧光 `<mark>` / 渐隐遮罩及 6 色多方案色板暗夜态；第 15 节为多选题分层微反馈与多方案胶囊暗夜适配；第 16 节为站外实证对账镜（`.xray-fact-*`）暗夜适配。 |

### 2.2 国际化上下文

| 路径 | 一句话职责 | 关键导出 |
| --- | --- | --- |
| `components/i18n.tsx` | 零依赖中英双语上下文与左下角切换器 | `LanguageProvider`、`useLocale()`（返回 `{ locale, setLocale, toggleLocale }`）、`LanguageToggle({ compact?, className? })`；持久化键 `localStorage["xray-locale"]`，跨组件同步事件 `xray-locale-change`。 |

### 2.3 `components/xray/` 全部活跃组件与模块（14 个文件）

| 路径 | 一句话职责 | 关键 Props / 导出函数 |
| --- | --- | --- |
| `components/xray/xray-types.ts` | 前后端共享核心类型契约 | `Locale`、`SliderLevel`、`SliderKind`、`ConditionSelectionMap`、`XRayQuestionMode`（`"binary" \| "multi_option" \| "open_tips"`）、`StanceTone`（8 值）、`XRayStanceOption`、`XRaySlider`、`NodeRequirement`、`CircuitBreakerAlert`、`XRayAnswerNode`（含可选 `keyPoints?: string[]`）、`XRaySandboxData`、`EvaluatedRequirement`、`EvaluatedNode`、`TippingPoint`、`StanceSummaryItem`、`ForceFieldEvaluation`、`ConditionVerdictKind`、`ConditionVerdictSummary`、`XRayQuestionPreparation`。 |
| `components/xray/xray-engine.ts` | 纯前端 0ms 确定性求值与结论引擎 | `getSliderKind`、`buildDefaultLevels`、`buildDefaultSelections`、`getRangeLevel`、`getChoiceLevels`、`normalizeAllowedLevels`、`formatRequirementText`、`findBestTippingPoint`、`evaluateForceField(sliders, nodes, selections, stances?, locale?)`、`buildConditionVerdictSummary(sliders, selections, evaluation, locale?, questionMode?)`。 |
| `components/xray/xray-flagship-mock.ts` | 旗舰真实样本与同题路由对齐器 | `FLAGSHIP_KAOYAN_DATA` / `FLAGSHIP_KAOYAN_DATA_EN`（6 条真实知乎回答，`questionMode: "binary"`）、`HOME_FLOATING_PROMPTS(_EN)`、`HOME_FLAGSHIP_CARD(_EN)`、`HOME_PREVIEW_PILLS(_EN)`、`matchPresetSandboxRoute(rawQuery)`、`getXRaySandboxById(id)`、`getLocalizedFlagshipData(locale)`。 |
| `components/xray/xray-archive-store.ts` | 纯前端本地「最近排查」档案引擎 | 常量 `XRAY_ARCHIVES_STORAGE_KEY = "xray_archives_v1"`、`XRAY_ARCHIVES_UPDATED_EVENT = "xray-archives-updated"`；导出 `LocalXRayArchive`、`normalizeArchiveQuery`、`makeLiveArchiveId`、`sanitizeSelectionsForSliders`、`buildConditionSummary`、`readXRayArchives`、`findArchiveByTarget`、`upsertXRayArchive`、`removeXRayArchive`、`clearXRayArchives`。 |
| `components/xray/AppSidebarShell.tsx` | Perplexity 风格可折叠左侧栏壳层 | Props：`defaultCollapsed?`、`activeNav?`、`activeArchiveId?`、`children`。桌面 `220px` 展开 / `60px` 图标轨，内置「最近排查」列表与角标、左下角 `<LanguageToggle>` + `<ThemeToggle>`，移动端 `< lg` 52px 顶栏 + 滑出抽屉。 |
| `components/xray/HomeHeroSearch.tsx` | 首页极简搜索框与鼠标坐标采集器 | 无 Props。定时轮换浮出问句（3.2s）、空输入跳 `activePrompt.targetHref`、手打走 `matchPresetSandboxRoute` 优先对齐；`requestAnimationFrame` 写 DOM CSS 变量并挂载 `.xray-cursor-beam` + `<KanshanXRaySpot mode="peek" />`。 |
| `components/xray/XRaySandbox.tsx` | 沙盘页主容器（吸顶栏 + 主画布 + 抽屉） | Props：`data`、`archiveQuery?`、`restoredFromCache?`、`onReanalyzeLive?`。自动还原/220ms 防抖写入本地档案；吸顶栏动态本地化副标题；旗舰题附「重新实时分析 ↻」跳 `&fresh=1`；透传 `questionMode` 给 `ForceFieldBoard`。 |
| `components/xray/LiveXRaySandbox.tsx` | 实时搜索页调度与紧凑扫描等待卡 | Props：`query: string`、`fresh?: boolean`。`!fresh && attempt === 0` 命中预设题自动 `router.replace`，否则优先 0 秒命中本地 `cachedData`；使用 `localeRef` 解耦语言与请求；展示看山 `scanning` 3 阶段文案 + 流光进度条 + `DecisionQuestionDialog`。 |
| `components/xray/ForceFieldBoard.tsx` | 结论条 + 四象限画布 + 矩阵表 + 4 格控件 | Props：`sliders`、`questionMode?`、`stances?`、`selections`、`evaluation`、`selectedNodeId`、`onChangeLevel`、`onToggleChoice`、`onApplyTippingPoint`、`onResetLevels`、`onSelectNode`。双 Tab「沙盘图 \| 条件对照表」+ 底部 4 格滑块常驻；主界面全静默等待后台对账，算完后自动浮现 `corroborated`（蓝 `✓ 站外有佐证`）与 `context_shift`（琥珀 `⚠ 站外有变化`）卡片角标。 |
| `components/xray/FactBenchPanel.tsx` | 抽屉内嵌单卡站外实证组件（`NodeFactBenchSection`） | Props：`nodeId`、`node`、`status`、`result`、`errorMessage`、`onRetry`。完整支持 `loading / ready(corroborated\|context_shift\|no_hard_evidence) / no_authoritative_sources / sources_only / error` 5 态（正常态无「重新核对」按钮），含 L3–L4 权威徽章、发布年月（有才显）、逐字站外引文、无实证温和免责、一键复制追问与站外来源外链。 |
| `components/xray/NodeDetailDrawer.tsx` | 右侧建议详情抽屉 | Props：含 `factBenchStatus`、`factBenchResult`、`factBenchError`、`onRetryFactBench`；导出 `expandRangeToSentence` 与 `buildHighlightedSummarySegments`。内置 `NodeFactBenchSection` 智能顺位：`context_shift` 置顶提醒，其余态紧跟「为什么适合/不适合你」下方、`[知乎摘要]` 上方；`[知乎摘要]` 绿标核心观点 + 红标冲突前提 + 长摘要默认 1–3 句精简摘录。 |
| `components/xray/BlindSpotPRPanel.tsx` | 集体盲区与知乎手动回流面板 | Props：`questionUrl`、`blindSpots`、`sampleCount?`。复用 `copyTextToClipboard` 提供「复制追问去知乎评论区问 ↗」与「作为创作选题复制」纯手动回流。 |
| `components/xray/DecisionQuestionDialog.tsx` | 事实/判断类问题改写确认弹窗 | Props：`query`、`reason`、`question`、`pending`、`onConfirm`、`onClose`。支持焦点管理与 `Esc` 关闭。 |
| `components/xray/KanshanXRaySpot.tsx` | 刘看山 X-Ray IP 三态分层 SVG 组件 | Props：`mode?: "peek" \| "scanning" \| "mini"`、`className?`。`useId()` 隔离 SVG 渐变/裁剪 ID，内置 6 层 3D 视差图层与 `scanning` 激光扫掠束，支持中英双语气泡。 |
| `components/xray/XRayLogo.tsx` | 品牌 X 光取景靶徽章 | Props：`size?: "sm" \| "md" \| "lg"`、`className?`。 |

### 2.4 新增站外实证对账后端与验证文件
| 路径 | 一句话职责 | 关键导出 / 说明 |
| --- | --- | --- |
| `lib/zhihu.ts` | 知乎 HTTP/CLI 统一封装 | 新增 `parseZhihuTimestamp`、`GlobalSearchEvidence`、`filterGlobalAuthoritativeItems`、`searchGlobalAuthoritative`；`fetchItems` 扩展支持 `search global`；`ZhihuAnswer` 增设可选 `editTime`。 |
| `lib/xray-fact-bench.ts` | 站外实证对账核心引擎 | 导出 `FactBenchError`、`FactBenchInputNode`、`runFactBench`；含 30m 缓存 `xrayFactBenchCacheV1`、双路并行检索、0 命中短路、防注入轻量对照与确定性 `nodeAlerts` 回挂。 |
| `app/api/xray/fact-bench/route.ts` | 站外实证对账 API 路由 | `POST /api/xray/fact-bench`（同源校验、JSON 校验、24000 字符上限、`private, no-store`）。 |
| `scripts/verify-fact-bench.cjs` | 站外实证对账回归脚本 | 离线 mock 验证域过滤、时间戳不伪造、0 命中短路、白名单防编造、30m 缓存/并发去重与 `sources_only` 降级。 |

---

## 3. 已落地的核心交互与数据契约

### 3.1 三类题型自适应引擎、固定排布进度条与 6 色分类色板
- **题型划分（`XRayQuestionMode`）**：
  - `binary`（二元取舍）：如「毕业后，考研还是直接工作？」，`evaluateForceField` 锁定 `stanceSummary` 顺序为 `positive`（左蓝）→ `neutral`（中灰）→ `caution`（右棕）；`ForceFieldBoard` 保留全部进度条 DOM 节点实现平滑推拉拔河。
  - `multi_option`（多方案选型）：如「小团队该选哪套 AI 编程工具？」，后端提取 2–6 个具体工具/方案短名（及明确主张组合时的 `多工具混用`），防全灰多色兜底；`stanceSummary` 严格保持 `stances` 原始顺序；前端 `buildConditionVerdictSummary` 基于排序副本 `rankedStances` 输出「单一集中指向」「唯一领先 + 最多 3 个绿区候选」「2–N 套方案并列打平」精简短句；`ForceFieldBoard` 升级为自适应换行的紧凑方案胶囊排（`.xray-option-chip` + 底部 `.xray-option-track` 占比微条，`fitCount === 0` 原位 `opacity-45` 淡灰态）。
  - `open_tips`（开放技巧）：如「长期熬夜有什么补救方法？」，`stances` 为空，结论条常驻展示中性可借鉴/冲突计数（绝不隐藏）。
- **6 色避红绿分类色板**（同步维护于 `ForceFieldBoard.tsx`、`NodeDetailDrawer.tsx` 与 `app/globals.css`）：

| `StanceTone` | 视觉色系 | 亮色背景 / 文字 |
| --- | --- | --- |
| `positive` / `option_a` | 知乎蓝 | `bg-[#EBF3FF]` / `text-[#0066FF]` / `bg-[#0066FF]` |
| `caution` / `option_b` | 暖琥珀 | `bg-amber-50` / `text-amber-800` / `bg-amber-600` |
| `option_c` | 紫罗兰 | `bg-violet-50` / `text-violet-800` / `bg-violet-600` |
| `option_d` | 青蓝 | `bg-cyan-50` / `text-cyan-800` / `bg-cyan-600` |
| `option_e` | 深靛蓝 | `bg-indigo-50` / `text-indigo-800` / `bg-indigo-600` |
| `neutral` | 石板灰 | `bg-slate-100` / `text-slate-700` / `bg-slate-500` |

### 3.2 四象限防重叠算法与可视化矩阵表
- **防重叠（`xray-engine.ts`）**：画布按 `920×560`、卡片定宽 `202px` 设计；`evaluateForceField` 先执行 24 轮 2D 排斥（`minDx = 24.5`、`minDy = 19.5`），若单侧节点 `>= 4` 或仍存在碰撞，自动触发双列交错安全槽位兜底（左列 `14.5 / 37.5`，右列 `62.5 / 85.5`，纵坐标 `13%–87%`），实测单侧 8 卡 `0` 重叠、`0` 越界。
- **矩阵表（`ForceFieldBoard.tsx` `view === "table"`）**：表头为「核心观点 / 答主」「当前结论」、N 个动态条件列（粗体 `shortLabel` + 蓝色 `当前：...` 所选档位）、「摘要依据」；单元格以超短胶囊展示 `— 不限` / `✓ 满足`（附简短档位）/ `✕ 需XX+` / `✕ 限XX内`，悬停 `title` 保留完整 `req.requirementText`。

### 3.3 右侧详情抽屉（`NodeDetailDrawer.tsx`）
- **第一屏顺序**：瘦身顶栏（`line-clamp-2` + 作者旁轻量 `authorBadgeText`）→ `circuitBreaker`（如有）→ **「为什么适合 / 不适合你」** 条件对照卡（冲突项置前，`你的 vs 要求` + 左竖线 2 行引用）→ **`[知乎摘要]`** → 底部评论（最多 3 条）。
- **核心观点绿标 + 冲突前提红标 + 默认精简摘录**：`buildHighlightedSummarySegments` 用 `Uint8Array` 按字符标记（绿标 `1` 专用于核心观点：`keyPoints` → 扩句 `shortClaim` → 扩句 `passed evidence`；红标 `2` 专用于冲突前提 `failedRequirements.evidence` 且覆盖绿标），纯 React `<mark className="xray-mark-fit | xray-mark-conflict">` 渲染；长摘要（`> 120` 字且有匹配摘录）默认展示 1–3 句完整原句「核心摘录」（`.xray-drawer-excerpt`），支持「展开完整摘要（共 N 字） ∨ / 收起摘要 ∧」切换并切卡自动重置。

### 3.4 本地档案存储与 0 秒回看（`xray-archive-store.ts`）
- 持久化键：`localStorage["xray_archives_v1"]`；同页同步事件：`window.dispatchEvent(new Event("xray-archives-updated"))`。
- 容量策略：最多保留 **8 条**档案，仅最近 **4 条**实时搜索题保留 `cachedData`（预置题不存 `cachedData`），配额溢出自动剥离 `cachedData` 保底保留历史与条件快照；`upsertXRayArchive` 在新写入缺省 `cachedData` 时自动继承同 ID 旧缓存。
- 左侧栏展开态最多展示 6 条（带选中蓝条、悬停 `×` 删除、一键清空与处境快照）；`60px` 窄轨态显示带总条数角标的时钟图标，点击直接展开侧栏。

### 3.5 同题路由对齐与 `&fresh=1` 强制重搜
- `matchPresetSandboxRoute(rawQuery)` 经 `NFKC` + 去标点空白 + 小写匹配旗舰同义问句（如 `毕业后考研还是直接工作`、`grad school or work right after graduation` 等）及原 URL/ID，统一归并到 `/xray/kaoyan_2026`。
- 首页浮出问句与 3 枚热门胶囊已在中英两套配置中完全对齐（`health` 统一为行动问句 `长期熬夜有什么补救方法？`）。
- 旗舰题吸顶栏提供「重新实时分析 ↻」链接跳至 `/xray/search?q=...&fresh=1`；`LiveXRaySandbox` 在 `fresh === true && attempt === 0` 时跳过预设重定向与本地缓存，直发 `/api/xray/analyze`。

### 3.6 刘看山 IP 三态与动画专项 Agent CSS 契约（严禁破坏！）
以下类名与 CSS 变量已被动画专项 Agent 在 `app/globals.css` 第 12 节深度绑定，后续改前端 **严禁重命名、移除或用 `overflow-hidden` 裁掉**：

| 挂载位置 | 必须保留的类名 / 变量 | 动画契约说明 |
| --- | --- | --- |
| `HomeHeroSearch.tsx` | `.xray-search-stage`、`.xray-search-bar`、`.xray-cursor-beam`、`.xray-floating-prompt`、`.xray-try-badge`；`<form>` 上由 rAF 写入的 `--mouse-x-px`、`--mouse-norm-x`、`--mouse-norm-y`、`--mouse-active` | 驱动搜索框顶边追光光斑与刘看山 6 层 3D 转头追焦；`<form>` 不可加 `overflow-hidden` 否则裁切扒边看山。 |
| `KanshanXRaySpot.tsx` | `.xray-kanshan-spot`、`.xray-kanshan-mode-{peek\|scanning\|mini}`、`.xray-kanshan-avatar`、`.xray-kanshan-bubble`、`.xray-kanshan-visor`、6 个 SVG 图层类 `.xray-ks-ears` / `.xray-ks-head` / `.xray-ks-eyes` / `.xray-ks-nose` / `.xray-ks-visor` / `.xray-ks-glint` 及 `.xray-ks-scan-beam` | `peek` 态继承父级 `--mouse-norm-*` 做分层视差；`scanning` 态触发护目镜往复光束与脉冲环。 |
| `LiveXRaySandbox.tsx` | `.xray-loading-track`、`.xray-loading-shimmer-bar` | 等待卡底部流光进度条动画。 |
| `app/page.tsx` | `.xray-home-step-1` ~ `.xray-home-step-4`、`.xray-step-arrow`、`.xray-flagship-card` | 首页阶梯入场与微动效。 |
| `ForceFieldBoard.tsx` / `NodeDetailDrawer.tsx` / `XRaySandbox.tsx` / `AppSidebarShell.tsx` | `.xray-sticky-header`、`.xray-board-canvas`、`.xray-quadrant-watermark`、`.xray-node-capsule`、`.xray-breaker-pulse`、`.xray-ctrl-card`、`.xray-ctrl-option`、`.xray-drawer-in`、`.xray-mark-fit`、`.xray-mark-conflict`、`.xray-summary-fade`、`.xray-sidebar-rail`、`.xray-sidebar-label`、`.xray-archive-card`、`.xray-archive-card-active`、`.xray-archive-empty`；第 15 节新增 `.xray-option-chip`、`.xray-option-track`、`.xray-choice-hit-pulse`、`.xray-choice-hit-ring`、`.xray-choice-block-shake`、`.xray-choice-block-ring`、`.xray-choice-idle-breath`、`.xray-choice-match-tag`、`.xray-drawer-excerpt` | 暗夜模式配色、多选内层微反馈与过渡动画锚点（注意 `.xray-choice-hit-pulse` / `.xray-choice-block-shake` 必须挂在胶囊内层 `<div>` 上，严禁与外层 `<button>` 的 `translate3d` 定位冲突）。 |

---

## 4. 「绝对不能回退」的防踩坑暗雷清单

1. **中英切换绝对不重跑 LLM、不重置滑块与分流**：
   - `LiveXRaySandbox.tsx` 的数据拉取 `useEffect` 依赖数组**只能包含** `[query, normalizedQuery, fresh, attempt, router]`，**绝不能放入 `locale` 或 `isEn`**（通过 `localeRef.current` 仅在真实请求时读取）；
   - 本地缓存命中判断**绝不能恢复 `cachedLocale === locale` 拦截**；
   - `<XRaySandbox>` 的 React `key` **必须是 `` `${data.id}:${attempt}` ``**，绝不能带 `locale` 前缀，否则切语言会卸载组件导致用户调好的滑块和打开的抽屉全丢。
2. **严禁破坏 `scripts/verify-xray-live.cjs` 的静态断言**：
   - 该脚本第 77–78 行硬性检查 `HomeHeroSearch.tsx` 必须包含 `"/xray/search?q="` 且**不得出现字面量** `'router.push("/xray/kaoyan_2026")'`；请始终通过 `activePrompt.targetHref` 与 `matchPresetSandboxRoute(rawTyped)` 变量跳转。
3. **首页与沙盘极简红线**：
   - 首页**严禁**重新加入迷你沙盘或冗长宣传标语；
   - 盲选弹窗 `XRayHookOverlay.tsx` 已彻底删除，**严禁**重新加回或阻断用户直达沙盘；但 `XRaySandboxData.xrayHooks` 字段与 `xrayHooks: []` 须保留以维持后端类型兼容。
4. **暗夜模式（`html[data-theme="dark"]`）样式同步红线**：
   - 凡在组件中新增带透明度的浅色背景/边框（如 `bg-xxx-50/75`、`border-xxx-400/50`）或新色系文本/胶囊，**必须同步在 `app/globals.css` 补充对应 `html[data-theme="dark"]` 覆写**；正文请优先使用已在暗夜映射表中的 `#1A1917` / `#44403C` / `#57534E` / `#6E6A63` / `#8A867E`。
5. **分类色板严禁使用红/绿**：
   - 四象限左右主分区已占用红（冲突/别照抄）与绿（契合/可以看）；所有立场/多方案分类色板必须严格使用蓝/琥珀/紫/青/靛蓝/灰，严禁引入红/绿胶囊造成语义混淆。
6. **XSS、合规文案与数据真实性红线**：
   - **严禁**使用 `dangerouslySetInnerHTML` 渲染任何摘要、高亮或用户输入（仅 `app/layout.tsx` 的静态常量 `INIT_SCRIPT` 除外）；
   - UI 必须标明 `[知乎摘要]` / 公开摘要，**严禁**出现「原文」「全文」「AI 建议你选择 X」「最佳答案」；
   - **严禁**伪造作者名、赞同数或知乎链接（缺失时展示「知乎回答 / Zhihu Answer」）；**严禁**破坏 `lib/xray-live.ts` 中的逐字引文校验 `answer.summary.includes(evidence)`。
7. **TS / PowerShell 本机环境坑**：
   - `tsconfig.json` 为 ES5 兼容目标：避免使用 `/u` 正则标志及对 `Set`/`Map` 直接 `for..of`；运行 `npx tsc --noEmit` 时建议加 `--incremental false`，以免生成冗余的 `tsconfig.tsbuildinfo`；
   - 本机为 Windows PowerShell 5.1，多命令串联用 `;` 而非 `&&`；若在本地 `next dev` 运行期间执行 `npm run build`，会覆写 `.next/` 导致旧 `next dev` 偶发 RSC 500，验证时建议用独立端口 `npx next start -p 309x` 或提示用户重启 `npm run dev`。

---

## 5. 跨界改动与后端队友（`frap`）同步备忘

以下 3 个位于队友地盘的文件均已在明确授权下进行了向后兼容升级（`git diff --stat lib/ app/api/` 共 `+404 / -76` 行），合并前请与队友 `frap` 同步确认：

| 跨界文件 | 改动量 | 改动原因与核心内容 | 同步注意事项 |
| --- | --- | --- | --- |
| `app/api/xray/analyze/route.ts` | `+17 / -4` | 读取请求体可选 `locale`（仅 `"en"` 生效，默认 `"zh"`），透传给 `prepareXRayQuestion(query, locale)` 与 `analyzeXRayQuestion(query, locale)`，503 兜底错误按 `locale` 双语返回。 | 100% 向后兼容旧请求（不传 `locale` 行为不变）。 |
| `lib/xray-question-intent.ts` | `+116 / -21` | `validateQuestionPreparation` / `requestPreparation` / `prepareXRayQuestion` 增加可选 `locale: Locale = "zh"` 参数；英文模式放宽改写问句上限至 120 字符并输出英文 `reason`；缓存键隔离语言，仍保持 `keywords` 逐字校验。 | 建议与队友同步确认英文改写缓存键策略，勿删 `keywords` 原句校验。 |
| `lib/xray-live.ts` | 跨界微改（2026-11-25 已再次升级） | 1. 内存缓存升级至 `xrayLiveCacheV6` / `xrayLivePendingV6`（按 `locale:query` 隔离）；<br>2. 新增可选 `locale` 支持（输出英文 `titleEn` / `sliders` / `displayClaim`，但 `shortClaim`、`keyPoints` 与 `evidence` 仍严格逐字来自中文 `answer.summary`）；<br>3. 支持三类题型 `questionMode`（`binary` / `multi_option` / `open_tips`）、`parseStances` 放宽至 6 项 + 8 种 `StanceTone` + 多方案防全灰多色自动兜底；<br>4. 提取可选 `keyPoints`（1–2 句逐字出自 `summary` 的核心主张/实操结论），顺带透传可选 `editTime`，并精简 `blindSpots[].detail`。 | 已通过队友脚本 `node scripts/verify-xray-live.cjs` 全量校验；切勿回退缓存版本号 `V6` 或削弱 `answer.summary.includes(...)` 与 `MIN_XRAY_SOURCES(6)` 门禁。 |
| `lib/zhihu.ts` | 跨界扩展（2026-11-25） | 新增 `parseZhihuTimestamp`（不伪造年份）与 `ZhihuAnswer.editTime`；`fetchItems` 扩展支持 `search global`（HTTP/CLI 双通道）；导出 `GlobalSearchEvidence`、`filterGlobalAuthoritativeItems` 与 `searchGlobalAuthoritative`（强制 HTTPS、禁知乎站内及黑名单、权威 L3–L5）。 | 向后兼容原有 `zhihu_search` / `question_answers` / `hot_list` 链路；已通过 `verify-xray-live.cjs` 与 `verify-fact-bench.cjs`。 |
| `lib/xray-fact-bench.ts`、`app/api/xray/fact-bench/route.ts`、`scripts/verify-fact-bench.cjs` | 新增隔离站外对账链路（2026-11-25 升级 `V2`） | `xrayFactBenchCacheV2`（30m 缓存 + 并发去重）、双路并行检索、0 命中短路（0 LLM 消耗）、逐卡全覆盖 `nodeBenchById`（漏卡自动补 `no_hard_evidence`）、`sources_only` 降级与同源/体积防护 API 路由及回归测试（含旗舰离线兜底逐字核验）。 | 完全物理隔离于 `/api/xray/analyze` 与 `lib/xray-sources.ts` 主链路。 |

---

## 6. 当前未提交工作区清单（基于 `git status -s`）

当前所有改动均停留在本地工作区，**均未 `git commit` 或 `git push`**。

### 6.1 前端新增 / 修改（含文档与静态资源）
- **新增未跟踪（`??`）**：
  - `components/i18n.tsx`
  - `components/xray/KanshanXRaySpot.tsx`
  - `components/xray/xray-archive-store.ts`
  - `public/kanshan/`（含 `kanshan-xray-cover.jpg`、`kanshan-xray-poster.svg`）
  - `docs/HANDOFF_IMPL.md`（本交接文档）
- **已修改（`M`）**：
  - `app/globals.css`、`app/layout.tsx`、`app/page.tsx`、`app/xray/[id]/page.tsx`、`app/xray/search/page.tsx`
  - `components/ThemeToggle.tsx`、`components/ZhihuFavorites.tsx`
  - `components/xray/AppSidebarShell.tsx`、`components/xray/BlindSpotPRPanel.tsx`、`components/xray/DecisionQuestionDialog.tsx`、`components/xray/ForceFieldBoard.tsx`、`components/xray/HomeHeroSearch.tsx`、`components/xray/LiveXRaySandbox.tsx`、`components/xray/NodeDetailDrawer.tsx`、`components/xray/XRaySandbox.tsx`、`components/xray/xray-engine.ts`、`components/xray/xray-flagship-mock.ts`、`components/xray/xray-types.ts`
  - `docs/DAILY.md`

### 6.2 已清理的旧 v1 冗余文件（`D`）
- 旧零引用前端组件：`components/ConditionRadarChart.tsx`、`components/HomeSearchBar.tsx`、`components/PresetCards.tsx`、`components/PrismRefractionOverlay.tsx`
- 旧吉祥物闲置素材：`outputs/preview/mascot-sizes.png`、`outputs/seedream/2026-11-16-mascot-prismo-v1-img-mwj5tqqa-jrvshy.jpg`、`public/mascot-32.svg`、`public/mascot.svg`

### 6.3 跨界后端文件（`M`，需与队友 `frap` 对齐后提交）
- `app/api/xray/analyze/route.ts`
- `lib/xray-live.ts`
- `lib/xray-question-intent.ts`

---

## 7. 已知小瑕疵 / 待续事项 & 交接验证记录

- **当前未完任务**：当前无遗留未完任务，本轮全部功能、Bug 修复与端到端实测均已闭环。
- **可供后续迭代参考的轻量观察项**：
  1. `public/kanshan/` 下的两份宣传素材（`kanshan-xray-cover.jpg`、`kanshan-xray-poster.svg`）目前尚未在页面中引用，入库提交前可与用户确认是否用于计划书/演示封面或移出提交列表。
  2. 实时搜索题在中文模式下缓存后切到英文界面时，界面外壳/结论句式/表头/吸顶副标题均切为英文，而底层中文滑块名与知乎原摘要保持原样不重跑（按既定产品决策防结论跳变）；若用户希望看英文版滑块，可主动点击顶栏「Re-analyze ↻」在英文态重新实时分析。
  3. 后续提交代码时严禁使用 `git add -A`，请按「前端提交」与「跨界后端同步提交」分批审慎暂存，确保绝不误入 `.env*`、`_research/` 或 `node_modules/`。
- **最新校验记录（2026-11-25 23:15，站外硬实证对账镜验收）**：
  - `npx tsc --noEmit --incremental false`：退出码 `0`；
  - `node scripts/verify-xray-live.cjs`：退出码 `0`（`PASS`）；
  - `node scripts/verify-fact-bench.cjs`：退出码 `0`（`PASS`）；
  - `npm run build`：退出码 `0`（全量静态页与含 `/api/xray/fact-bench` 的 API 路由编译通过）；
  - 合规与红线静态扫描：退出码 `0`（新增与修改代码零命中禁词与 `dangerouslySetInnerHTML`，严守白名单边界）。

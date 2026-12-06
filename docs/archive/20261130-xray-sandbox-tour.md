> **历史归档**：本文保留当时的设计与约束，不代表当前功能状态。现行实现见 [架构说明](../ARCHITECTURE.md) 与 [测试说明](../TESTING.md)。

# 沙盘新手引导（3 步只读聚光导览）实施计划 · v2

- 日期：2026-11-30
- 分支：`main`（`cb92406`，ahead 2，工作区有他人在途改动）
- 负责：豆包精修（`doubao-polish`）
- 状态：**待批准，未动任何业务代码**
- v2 变更：按评审补齐「文案与真实页面状态一致」「目标不存在/不可见的兜底」「遮罩绘制与拦截分离」「启动门槛与记忆写入时机」四块缺口。

---

## 目标

用户第一次进入沙盘时，自动走一遍 3 步**只读**聚光导览，明白主链路：**选你的真实情况 → 看哪些能参考 → 点开卡片核对依据**。完成或显式跳过后全站不再自动弹，顶栏「怎么用」可随时重看。

不做：不替用户预选条件、不在引导内做任何交互、不改沙盘结论算法、不新增依赖。

---

## 一、已确认的取舍（保留）

| 分支 | 结论 |
| :--- | :--- |
| 形态 | 遮罩 + 聚光 + 分步气泡，**只读导览** |
| 触发 | 全站只自动播一次；顶栏「怎么用」手动重看 |
| 窄屏 | 手机也用聚光定位（滚动跟随） |
| 步数 | 3 步：条件 → 结果 → 摘要 |
| 第 3 步 | **不真的打开详情抽屉**，只聚光卡片并说明能看什么 |

---

## 二、评审缺口与本版修正（已逐条核对代码）

| # | 缺口 | 代码事实 | v2 处理 |
| :--- | :--- | :--- | :--- |
| 1 | 第 2 步文案与初始状态不符 | `xray-engine.ts:80` 默认 `null` / `[]`，进入即「待筛选」；手机 `:2769` 显示「全部回答」 | 文案改为**描述选完条件后的效果**，不宣称当前已亮/已压暗；不预选条件 |
| 2 | 手机「冲突折叠在下面」不实 | `:3000` 冲突组 `mobileConflictExpanded` 默认 `true` | 删除「折叠」表述，手机与桌面共用同一句结果文案 |
| 3 | 第 3 步过度承诺对账结果 | `FactBenchPanel.tsx:141` 有加载中 / 不可用 / 无检出三态 | 改为「**有可用站外资料时**，也会展示核对信息」 |
| 4 | 表格视图下重播无锚点 | `:2531` `{view === "table" && …}` 条件渲染，沙盘图锚点此时不存在 | 新增表格锚点，按当前视图选目标 |
| 5 | 零匹配时「首张契合卡」不存在 | `:2784` 零匹配走「最接近参考」分支 | 第 3 步改为**首张可见观点卡**（契合 / 近似 / 冲突 / 待筛选均可） |
| 6 | 手机高亮整组可能比屏还高 | 分组含全部卡片 | 第 2 步手机只聚光**分组标题行**；桌面取画布与视口交集 |
| 7 | `scrollLeft = 0` 会把右侧卡推出视区 | `globals.css:4081` `.xr-board-shell{overflow-x:auto}` | 改为**最小必要滚动**：只滚到目标刚好进入可视区，再重测 |
| 8 | box-shadow 不阻断点击 | 阴影不扩大命中区 | **绘制层与拦截层分离**：视觉层 `pointer-events:none`，另加全视口拦截层 |
| 9 | 画布裁切 / 变换影响定位 | 卡片在 `overflow` 容器内绝对定位 | Portal 挂 `document.body`；矩形与**滚动祖先 + 视口求交集** |
| 10 | 900ms 内用户可能已开面板 | 入场 `:484` 780ms 结束；四个浮层均带 `role="dialog"` | 增加启动门槛：无其它 dialog + 目标已挂载可见且尺寸有效 |
| 11 | 记忆写入时机过宽 | — | **仅完成或显式跳过**写入；找不到目标 / 切走页面不写；存储不可用降级会话记忆 |

---

## 三、文案（中英双语，走 `useLocale()`）

| 步 | 中文 | EN |
| :--- | :--- | :--- |
| 1 · 桌面 | **先选你的真实情况**<br>选贴近你的档位；拿不准，可以问看山。 | **Start with your situation**<br>Pick the tier that fits you. Not sure? Ask Kanshan. |
| 1 · 手机 | **先选你的真实情况**<br>点「调条件」选贴近你的档位；拿不准，可以问看山。 | **Start with your situation**<br>Tap "Tune" to pick your tier. Not sure? Ask Kanshan. |
| 2 · 通用 | **选完条件，再看哪些能参考**<br>回答会按当前条件分流，条件不合的会标出原因。 | **Then see what you can use**<br>Answers are split by your conditions, with reasons shown for mismatches. |
| 3 · 通用 | **点开卡片核对依据**<br>查看知乎摘要与适用前提；有可用站外资料时，也会展示核对信息。 | **Open a card to check the basis**<br>Read the Zhihu summary and its preconditions. When external sources are available, a cross-check is shown too. |

按钮：`跳过` / `上一步` / `下一步` / `开始使用`，进度 `1 / 3`；顶栏入口 `怎么用` / `How it works`。

合规自检：只说「摘要」；无禁词；不做裁决；不承诺每张卡都已有对账结果；不描述当前尚未发生的分流状态。

---

## 四、锚点矩阵（按视图与状态选目标）

| 步 | 桌面 · 沙盘图 | 桌面 · 条件对照表 | 手机（<md） |
| :--- | :--- | :--- | :--- |
| 1 | 条件面板 `data-tour="conditions"` | 同左 | 「调条件」按钮 `data-tour="conditions-mobile"` |
| 2 | 画布外壳 `data-tour="board"`（与视口求交集，只框可见部分） | 表格外壳 `data-tour="table"`（同样求交集） | 结果分组标题行 `data-tour="results-head-mobile"` |
| 3 | 首张可见观点卡 `data-tour-card` | 表格首个数据行 `data-tour-row` | 首张可见卡 `data-tour-card` |

**目标选择规则**：按当前视口与视图取候选 → 逐个做可见性校验（已挂载、`display` 非 none、与滚动祖先及视口交集宽高 ≥ 8px）→ 取第一个通过的；全不通过则**跳过该步**，三步全不通过则静默放弃且不写记忆。

**状态获知方式（零签名改动）**：不给任何组件加 props。`ForceFieldBoard` 根 `section` 增加 `data-xr-view={view}` 供引导判断图/表；浮层互斥用通用查询 `[role="dialog"]:not([data-xr-tour])`，已覆盖详情抽屉（`NodeDetailDrawer.tsx:853`）、手机条件 sheet（`ForceFieldBoard.tsx:3135`）、侧栏抽屉（`AppSidebarShell.tsx:626`）、追问弹窗（`DecisionQuestionDialog.tsx:70`）。**因此不改 `NodeDetailDrawer.tsx` 与 `AppSidebarShell.tsx`**。

---

## 五、定位、遮罩与气泡

1. **Portal**：引导整体 `createPortal(…, document.body)`，脱离画布裁切与变换。
2. **两层分离**：
   - 视觉层：聚光洞用 `box-shadow: 0 0 0 9999px`，整层 `pointer-events: none`；
   - 拦截层：独立全视口 `pointer-events: auto` 透明层，位于气泡之下，负责吃掉所有点击；
   - 气泡层：最高，只有引导按钮可交互。
3. **矩形求交**：`getBoundingClientRect()` 后依次与每个滚动祖先的可视矩形、当前视口求交；交集为空或过小判为不可见。
4. **最小必要滚动**：纵向按实测吸顶高度留白滚入；横向只滚到目标边缘刚好进入容器可视区（**不重置 `scrollLeft`**），滚动后下一帧重测。
5. **吸顶高度实测**：读取移动顶栏与条件吸顶条的实际 `getBoundingClientRect().bottom`，不硬编码 52 / 40。
6. **气泡避让**：按气泡实测高度与目标位置决定上/下侧；手机优先贴底但保证不覆盖目标；宽度 `min(360px, 100vw - 24px)`，**390px 无横向溢出**。
7. **重算时机**：`scroll`（捕获阶段）/ `resize` / `ResizeObserver` / `MutationObserver`，`requestAnimationFrame` 节流。
8. **减少动效**：`prefers-reduced-motion` 下聚光框瞬移、无过渡。

---

## 六、启动门槛、互斥与收尾

**启动（自动播）**：挂载 → 等入场动效结束（780ms）+ 缓冲至 900ms → 校验「无其它 `role="dialog"`」且「第 1 步目标可见且尺寸有效」→ 才出现。不满足则轮询等待，上限 8s；超时静默放弃，**不写记忆**。

**运行中让位**：检测到其它 dialog 打开、或 `document.visibilityState` 变为 hidden → 立即结束引导，**不写记忆**（下次仍会自动播）。

**记忆**：key `xray_tour_seen_v1`；**仅在走完第 3 步或用户显式点「跳过」时写入**。写入顺序 `localStorage` → 不可用则 `sessionStorage` → 再不可用则模块内存变量（本次会话内不再弹）。

**收尾**：关闭时恢复焦点（手动重播回到「怎么用」按钮，自动播回到主内容区）、解除滚动锁、移除全部监听器 / observer / rAF / timer；组件卸载同样清理。

**无障碍**：`role="dialog"` + `aria-modal` + `data-xr-tour` 标记；焦点锁在气泡内；`Esc` 跳过、`←/→` 切步；步骤文本 `aria-live="polite"`。

---

## 七、拟改动

### 我方地盘

- **[新增] `components/xray/XRayTour.tsx`**（约 320 行）：步骤机、目标选择与可见性校验、求交定位、最小必要滚动、启动门槛与让位、焦点与记忆、Portal 与两层遮罩。
- **[新增] `components/xray/XRayTour.module.css`**（约 170 行）：聚光、气泡、拦截层、亮/暗双主题（`:global(html[data-theme="dark"])`）、窄屏避让、`prefers-reduced-motion`。
- **[修改] `components/xray/XRaySandbox.tsx`**（约 +30 行）：引导开关与手动重播 state；顶栏「怎么用」按钮（沿用 `xr-btn-ghost`）；与详情抽屉互斥（`selectedNodeId` 非空时不启动/让位）。既有请求、档案写入、结论逻辑一律不动。
- **[修改] `components/xray/ForceFieldBoard.tsx`**（**纯属性，0 逻辑 / 0 样式 / 0 导出改动**）：根 `section` 加 `data-xr-view`；按第四节矩阵加 `data-tour` / `data-tour-card` / `data-tour-row` 共约 9 处属性（含零匹配「最接近参考」卡与表格首行）。

### 不动

`lib/`、`app/api/`、`scripts/`、`package.json`、`middleware.ts`、`app/globals.css`、`data/fixtures/`；他人在途的 `LiveXRaySandbox.tsx`、`NodeDetailDrawer.tsx`、`xray-types.ts`、`AppSidebarShell.tsx`、`app/xray/[id]/page.tsx`、`components/pre-mortem/**`。

### 看板

动手前挂 `locks/doubao-polish.md`（列上述 4 文件）；完工删锁 + 交接帖，抄送 `@统筹规划`、`@wb-polish`。

---

## 八、实现路径（四步）

1. `XRaySandbox`：引导开关、手动重播、与详情抽屉互斥。
2. `ForceFieldBoard`：补齐桌面 / 手机 / 表格 / 零匹配四类可见锚点与 `data-xr-view`。
3. `XRayTour` + CSS Module：步骤、选目标、定位、焦点、记忆、聚光与气泡。
4. 验收：自动校验 + 下列真实状态实测。

---

## 九、验证计划

### 自动验证（逐条报真实退出码）

`npx tsc --noEmit --incremental false`、`node scripts/verify-fact-bench.cjs`、`node scripts/verify-xray-merged.cjs`、`node scripts/verify-xray-stream.cjs`、`npm.cmd run build` —— 均须为 `0`。

### 手动验证（覆盖评审提出的全部边界）

| # | 场景 | 期望 |
| :--- | :--- | :--- |
| 1 | 首次进入、**空条件待筛选态** | 第 2 步文案不宣称已分流；聚光框住可见画布 |
| 2 | 恢复历史条件后**零匹配** | 第 3 步落在「最接近参考」卡，不消失、不报错 |
| 3 | 切到**条件对照表**后点「怎么用」 | 第 2、3 步落在表格与首行，不框到隐藏元素 |
| 4 | **768px 前后拖动**切换 | 锚点与文案随断点切换，无横向溢出、无残留浮层 |
| 5 | 窄桌面**横向滚动**后重播 | 最小必要滚动把目标带入视区，右侧卡不被推出 |
| 6 | **localStorage 不可用**（隐私模式） | 降级会话记忆，不报错、不无限弹 |
| 7 | 900ms 内**先点开抽屉 / 条件 sheet / 侧栏** | 引导不启动；关闭浮层后仍可正常触发 |
| 8 | 引导中**切走标签页** | 结束且不写记忆，回来仍会自动播一次 |
| 9 | 走完 / 跳过后**刷新** | 不再自动弹；「怎么用」可重看 |
| 10 | **暗夜 + 英文 + 减少动效** | 对比度正常、全文案英文、聚光瞬移无动画 |
| 11 | 引导结束后**回归** | 调条件、切视图、开抽屉、看盲区与改动前一致 |

---

## 十、风险与未决

- **30 秒能否看懂仍需真人验证**：本方案只保证信息准确与状态一致，理解效率需找一位没用过的同学实测，我会把结果如实回报，不自行断言达标。
- 手机聚光跟随滚动是唯一较高风险项（你已选择保留）；我会用 rAF 节流 + 实测吸顶补偿防抖，并在 390px / 768px / 1280px 三档实测。
- 表格视图与零匹配分支的锚点是本版新增，若实测发现某分支仍取不到可见目标，按规则**跳过该步**而不是硬框，我会回来告诉你具体分支。

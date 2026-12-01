# 实施记录（walkthrough）

## 2026-11-30 · 沙盘新手引导（3 步只读聚光导览）

- 计划：`docs/plans/20261130-xray-sandbox-tour.md`（v2，已获批准）
- 分支：`main`（`cb92406`，ahead 2）；**未 commit、未 push**
- 执行：豆包精修（`doubao-polish`）

### 改动文件

| 文件 | 类型 | 内容 |
| :--- | :--- | :--- |
| `components/xray/XRayTour.tsx` | 新增 | 引导组件：启动门槛、目标选择、求交定位、最小必要滚动、焦点与键盘、完成记忆、Portal 双层遮罩 |
| `components/xray/XRayTour.module.css` | 新增 | 聚光 / 气泡 / 拦截层样式，复用 `--xr-*` 令牌，暗夜与窄屏、`prefers-reduced-motion` |
| `components/xray/XRaySandbox.tsx` | 修改 | +28 行：`tourOpen` state、900ms 自动播、与详情抽屉互斥、顶栏「怎么用」按钮、挂载 `<XRayTour />` |
| `components/xray/ForceFieldBoard.tsx` | 修改 | +14 / −2 行，**纯属性**：`data-xr-view`、`data-tour`（conditions / conditions-mobile / board / table / results-head-mobile）、`data-tour-card` ×4、`data-tour-row` |

未碰：`lib/`、`app/api/`、`scripts/`、`package.json`、`middleware.ts`、`app/globals.css`、`NodeDetailDrawer.tsx`、`AppSidebarShell.tsx`、`LiveXRaySandbox.tsx`、`xray-types.ts`、`components/pre-mortem/**`。

### 关键实现点

- **遮罩两层分离**：`.visual`（`pointer-events:none`，`box-shadow: 0 0 0 9999px var(--xr-backdrop)` 画聚光）＋ `.blocker`（全视口 `pointer-events:auto`、`touch-action:none` 吃点击）。
- **Portal 到 `document.body`**，`z-index: 80`，脱离画布裁切；矩形与所有裁切祖先及视口求交，交集 < 8px 判为不可见。
- **最小必要滚动**：纵向按实测吸顶底边避让；横向只把目标滚进容器可视区，**不重置 `scrollLeft`**。
- **启动门槛**：900ms 后请求开启 → 组件内每 200ms 校验「无其它 `role="dialog"`＋页面可见＋第 1 步目标可见」，上限 8s，超时 `yield` 且**不写记忆**。
- **记忆**：`xray_tour_seen_v1`，仅 `complete` / `skip` 写入；`localStorage → sessionStorage → 内存` 三级降级。
- **让位**：运行中每 300ms 检查，出现其它浮层或标签页隐藏立即结束且不写记忆；`XRaySandbox` 侧 `selectedNodeId` 非空也会关闭引导。
- **不锁 body 滚动**（需要程序化滚动跟随），交互阻断交给拦截层。

### 验证命令与结果（真实退出码）

| 命令 | 退出码 |
| :--- | :--- |
| `npx tsc --noEmit --incremental false` | 0 |
| `node scripts/verify-fact-bench.cjs` | 0（PASS） |
| `node scripts/verify-xray-merged.cjs` | 0（PASS） |
| `node scripts/verify-xray-stream.cjs` | 0（PASS） |
| `npm.cmd run build` | 0 |

两次环境插曲，均非本次代码问题，如实记录：

1. 首次 `npm.cmd run build` 失败于 `components/pre-mortem/checkup-content.ts` 缺 `continueDown` —— 另一 Agent 正在途编辑（`checkup-schema.ts` 与内容表相差 12 秒写入）。等待 75 秒后对方补完，`tsc` 与 `build` 均恢复 0，我未改动其任何文件。
2. 随后 `build` 仍报退出码 1，但日志显示编译与类型检查全部通过、路由表完整；根因是本机 pwsh 会话 PATH 缺 `C:\Windows\System32`，`npm.cmd` 前置的 `chcp` 找不到（同一原因导致 `git` 也需全路径调用）。补 `PATH` 后重跑，退出码 **0**。

### 尚未验证

本机 3000 / 3001 / 3002 无运行中的预览实例，未新起 dev server（避免与其他 Agent 的根目录 `.next` 冲突），因此**浏览器实测未做**，计划第九节 11 项手动场景待人工核验。30 秒能否看懂仍需真实新用户验证。

> 后续补记：浏览器实测已于同日 21:5x 完成，见下一节。

---

## 2026-11-30（第二轮）· 修复引导「一闪即消失」

### 根因

`hasForeignDialog()` 用 `[role="dialog"]:not([data-xr-tour])` 判断外部浮层，但 `data-xr-tour` 只标在引导**外层根容器**上，气泡自身带 `role="dialog"` 却没有该属性 → 选择器命中引导自己 → 运行中每 300ms 的守卫触发 `finish("yield")` → 闪退。`yield` 不写记忆，所以重新进入与手动重播同样闪退。

### 改动（仅 1 个文件）

`components/xray/XRayTour.tsx` · `hasForeignDialog()`：

```diff
-  return Boolean(document.querySelector('[role="dialog"]:not([data-xr-tour])'));
+  const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"]');
+  for (...) {
+    if (el.closest("[data-xr-tour]")) continue;          // 排除整棵引导子树
+    if (hidden / aria-hidden / getClientRects().length===0) continue;  // 忽略隐藏浮层
+    if (visibility:hidden / opacity:0 / 零面积) continue;
+    return true;
+  }
+  return false;
```

未删除检测、未关闭自动播放、未加延时；真实浮层互斥与记忆规则（完成 / 跳过 / Escape 才写，让位与目标缺失不写）保持不变。其余文件一个字节未动。

### 隔离验证环境

- 副本：`.agent-board/launch/doubao-tour`（git 排除），robocopy 同步 `app / components / lib / scripts / data / public` + 根配置，**含全部未提交改动**；`node_modules` 用 junction 复用，`.env.local` 只写 `NEXT_PUBLIC_APP_URL`，不含任何密钥。
- dev 跑在副本的 **3100** 端口、写副本自己的 `.next`；主仓库 `.next` 全程未写。
- 构建前先停 dev，再在副本内 `npm.cmd run build`，不与任何运行中的 dev 共写 `.next`。
- 副本首次构建报 `Can't resolve '@/docs/mockPrism.json'`（`components/prism-data.ts` 引用），补拷该 JSON 后通过；属副本缺文件，非代码问题。

### 验证结果（真实退出码）

| 命令 | 位置 | 退出码 |
| :--- | :--- | :--- |
| `npx tsc --noEmit --incremental false` | 主仓库 | 0 |
| `node scripts/verify-xray-stream.cjs` | 主仓库 | 0（PASS） |
| `node scripts/verify-fact-bench.cjs` | 主仓库 | 0（PASS） |
| `node scripts/verify-xray-merged.cjs` | 主仓库 | 0（PASS） |
| `npm.cmd run build` | 隔离副本 | 0 |
| `node verify-tour.cjs`（Edge headless + CDP） | 副本 dev 3100 | 0，**35/35 PASS** |

浏览器实测覆盖：首屏停留 3.5s 不闪退、聚光对准条件面板、三步前进/后退、完成写记忆、完成后刷新不再自动弹、手动重播同样稳定、Escape 关闭并记已看、跳过写记忆、真实详情抽屉出现时让位且不写记忆、隐藏 `role=dialog` 不误阻塞、手机 390px 三步可达且横向溢出 0、英文壳与文案、暗夜气泡 `rgb(18,27,48)`、减少动效 `transition-duration: 0s`、全程零 JS 运行时错误。

截图：`tour-desktop-step1.png`、`tour-mobile-step1.png`、`tour-dark-step1.png`；逐条结果 `tour-verify-result.json`。

### 仍未验证

「30 秒内能否看懂」需真实新用户操作，非自动化可断言。

---

## 2026-12-01 · 决策体验：跳过提示只在每轮第 1 问出现

### 需求与口径

用户反馈「点一下或按空格，立刻显示整句」这句灰字提示每问都出现，太吵。经确认口径＝**每轮的第 1 问**（不是全局仅首次使用）：换一个决定重新开始时，第 1 问仍提示一次；第 2、3 问不再出现。

### 定位

- 文案源：`checkup-content.ts:430`（中）/ `:451`（英），字段 `shell.skipTyping`。
- 唯一渲染点：`DecisionCheckup.tsx:307`，原条件只有 `isTyping`，故三问都显示。
- 对照：`DecisionJourney.tsx:476` 的 `jr-skip-hint` 已用 `hintShownRef` 控制，本轮不再显示，**无需改动**。

### 改动（仅 1 个文件，+4 / −1）

`components/pre-mortem/DecisionCheckup.tsx`：

```diff
-{isTyping && <p className="ck-skip-hint" aria-hidden="true">{shell.skipTyping}</p>}
+{/* 跳过提示只在每轮第 1 问出现；第 2、3 问不再重复打扰（读屏 aria-label 仍保留） */}
+{isTyping && qi === 0 && (
+  <p className="ck-skip-hint" aria-hidden="true">{shell.skipTyping}</p>
+)}
```

`qi = questionIndexOf(state)`（0/1/2）本就存在于 render 作用域，未新增 state / ref / 依赖。

保留未动：状态机与计时推进、点击与空格跳过逻辑、`ck-stage` 上的 `aria-label={shell.skipTyping}`（不可见，读屏用户在第 2、3 问仍被告知可跳过）、文案表、`checkup.css`、`CheckupStart.tsx`。

### 验证结果（真实退出码）

| 命令 | 位置 | 退出码 |
| :--- | :--- | :--- |
| `npx tsc --noEmit --incremental false` | 主仓库 | 0 |
| `node scripts/verify-decision-checkup.cjs` | 主仓库 | 0（39 项 PASS） |
| `node scripts/verify-decision-journey.cjs` | 主仓库 | 0（PASS，1 项既有 WARN） |
| `node scripts/verify-xray-stream.cjs` | 主仓库 | 0 |
| `node scripts/verify-fact-bench.cjs` | 主仓库 | 0 |
| `node scripts/verify-xray-merged.cjs` | 主仓库 | 0 |
| `npm.cmd run build` | 隔离副本 | 0 |
| `node verify-checkup-hint.cjs`（Edge headless + CDP） | 副本 dev 3100 | 0，**12/12 PASS** |

`verify-decision-journey.cjs` 的 WARN（`kaoyan_2026/kaoyan-s2`、`city_tier_2026/city-s2` 无「算过」选项）是既有内容问题，与本次改动无关，未处理。

浏览器实测覆盖：Q1 打字有提示、Q2/Q3 打字无提示、Q2 无提示仍可点击补全整句（0 → 22 字）、点界面「重新聊一个决定」后新一轮 Q1 提示恢复、英文壳文案正确且 Q2 无提示、暗夜正常、手机 390px 规则一致且横向溢出 0、减少动效直接进 `q1_await`、全程零 JS 运行时错误。

截图：`checkup-q1-hint.png`、`checkup-q3-nohint.png`、`checkup-dark-q1.png`；逐条结果 `checkup-hint-result.json`。

### 隔离与协作

- 构建与实测全部在 `.agent-board/launch/doubao-tour` 副本（robocopy 同步当前工作区，含他人未提交改动），主仓库 `.next` 全程未写。
- 开工挂锁 `locks/doubao-polish.md`，与 `agy-ui`（`CheckupStart.tsx` + `checkup.css`）无文件交集；完工删锁并留交接帖。
- 未 commit、未 push、未改 `package.json`、未装依赖。

---

## 2026-12-01（第二处）· 删除 End Card 的「聊完了。」灰字标签

### 需求与定位

用户截图指的是 End Card 上那行 12px 灰字。`shell.doneTitle`（「聊完了。」/「That's it for now.」）在 `DecisionCheckup.tsx` 有两处渲染：

| 位置 | 类名 | 视觉 | 处理 |
| :--- | :--- | :--- | :--- |
| `:364` | `.ck-done-label` | 12px 灰字，`done` 态固定追加 | **删除**（截图就是它） |
| `:360` | `.ck-closer.is-neutral` | 23–34px 大字，仅 `closer.text` 为空时兜底 | 保留，保证 End Card 不空白 |

用户确认只删这句，底部合规声明「知乎内容均为公开摘要，非完整回答。不做裁决，不替你选。」保留。

### 改动（同一文件，−1 行）

```diff
 {state === "done" && (
   <>
-    <p className="ck-done-label">{shell.doneTitle}</p>
     <div className="ck-exits" data-no-skip>
```

`checkup-content.ts` / `checkup-schema.ts` 的 `doneTitle` 字段保留（兜底仍在用）。`checkup.css` 里 `.ck-done-label` 规则变成未引用，但该文件属 @agy-ui 锁定范围，未动，留给 CSS 归属方清理。

### 验证结果（真实退出码）

| 命令 | 位置 | 退出码 |
| :--- | :--- | :--- |
| `npx tsc --noEmit --incremental false` | 主仓库 | 0 |
| `node scripts/verify-decision-checkup.cjs` | 主仓库 | 0 |
| `node scripts/verify-decision-journey.cjs` | 主仓库 | 0（1 项既有 WARN） |
| `node scripts/verify-xray-stream.cjs` | 主仓库 | 0 |
| `node scripts/verify-fact-bench.cjs` | 主仓库 | 0 |
| `node scripts/verify-xray-merged.cjs` | 主仓库 | 0 |
| `npm.cmd run build` | 隔离副本 | 0 |
| `node verify-endcard.cjs`（Edge headless + CDP） | 副本 dev 3100 | 0，**8/8 PASS** |

实测覆盖：走完三问进入 `done` 后无 `ck-done-label`、End Card 全文不含「聊完了。」、收束句仍在且非兜底、4 个出口按钮与合规声明俱在、英文壳同样无标签且合规声明保留、手机 390px 无横向溢出、零 JS 运行时错误。

截图：`endcard-no-label.png`、`endcard-mobile.png`；逐条结果 `endcard-result.json`。

### 边界

同前：隔离副本构建与实测，主仓库 `.next` 未写；未 commit / push、未改 `package.json`。

---

## 2026-12-01（第三处）· 兜底中性标题「聊完了。」也删除

### 需求

用户要求把剩余那处「聊完了。」也删掉，即 `closer.text` 为空时的中性兜底大标题（`.ck-closer.is-neutral`）。至此 `shell.doneTitle` 在 UI 中不再有任何渲染点。

### 改动（同一文件，本次 +7 / −5）

```diff
-            {closer.text ? (
-              <p className="ck-closer">{closer.text}</p>
-            ) : (
-              <p className="ck-closer is-neutral">{shell.doneTitle}</p>
-            )}
+            {/* 无收束句时不再显示中性标题，直接留白交给下方出口 */}
+            {closer.text && <p className="ck-closer">{closer.text}</p>}
```

配套一处必要的时序调整（否则兜底分支会出现 1.5s 纯空白拍）：

```diff
-      setCloser(closerFor(pack, q1, q2));
+      const next = closerFor(pack, q1, q2);
+      setCloser(next);
+      // 没有收束句就没有可停留的内容，直接给出出口，不留 1.5s 空白拍。
+      if (!next.text) {
+        go("done");
+        return;
+      }
       go("closer");
```

正常收束句路径（level 1 / 2）行为逐拍不变。`doneTitle` 字段与 `pack.neutralTitle` 保留在内容表与契约中（契约校验仍要求非空），只是 UI 不再消费；`checkup.css` 的 `.ck-closer.is-neutral`、`.ck-done-label` 两条规则现已无引用，属 @agy-ui 锁定文件，未动。

### 验证结果（真实退出码）

| 命令 | 位置 | 退出码 |
| :--- | :--- | :--- |
| `npx tsc --noEmit --incremental false` | 主仓库 | 0 |
| `node scripts/verify-decision-checkup.cjs` | 主仓库 | 0 |
| `node scripts/verify-decision-journey.cjs` | 主仓库 | 0（1 项既有 WARN） |
| `node scripts/verify-xray-stream.cjs` | 主仓库 | 0 |
| `node scripts/verify-fact-bench.cjs` | 主仓库 | 0 |
| `node scripts/verify-xray-merged.cjs` | 主仓库 | 0 |
| `npm.cmd run build` | 隔离副本 | 0 |
| `node verify-endcard.cjs`（正常流程） | 副本 dev 3100 | 0，**8/8 PASS** |
| `node verify-endcard-fallback.cjs`（兜底分支） | 副本 dev 3100 | 0，**5/5 PASS** |

兜底分支的触发方式：现有人工内容 9 个极性组合全覆盖，level 3 在 UI 上走不到，因此**只在隔离副本**里临时把 `closerFor` 改成恒返回 `{text:null, level:3}`，跑完实测后立即用主仓库文件还原（已核对副本与主仓库均无临时标记残留）。主仓库该文件全程未改。

兜底实测结论：`data-closer-level=3` 已触发、End Card 全文不含「聊完了。」、不渲染 `.ck-closer`、4 个出口与合规声明照常给出、末次作答到 `done` 仅 615ms（无 1.5s 空白）。

截图：`endcard-fallback.png`；逐条结果 `endcard-fallback-result.json`。

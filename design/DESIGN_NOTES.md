# Stitch 设计映射与视觉基线笔记

> 整理时间：2026-09-09
> 目的：为后续 React 实现阶段提供唯一可参考的设计基线与页面映射。本文件**不替代** `REQUIREMENTS.md` 与 `STITCH_PROMPT.md`，冲突时按"以需求为准"原则处理并报告。
> 范围：阶段 0.5 调研产出。**未编写任何前端代码**，未修改 `REQUIREMENTS.md` / `STITCH_PROMPT.md` / `stitch_/` 下的原始文件。

---

## 一、Stitch 页面 ↔ 需求页面映射表

> 判定依据：每个 `code.html` 中带有 `aria-current="page"` 的导航项 `data-path`，以及 `<h1>` / `<h2>` 标题。`_11` 没有侧边栏与 h1，但其 `<body>` 含"flex items-center justify-center"且出现"访问凭据鉴权失败 / 用户名 / 密码"，确认为登录页。

| Stitch 路径 | 实际页面（中文） | 实际页面（侧边栏 data-path） | 主要 `<h1>` | 需求 §7.2 编号 | 第一 / 第二阶段 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| `stitch_/_11/code.html` | **登录页** | （无侧栏） | （无 h1） | **P01** | 第一阶段 | 暗色背景居中卡片，含"访问凭据鉴权失败"提示语；登录失败场景已在设计稿中体现 |
| `stitch_/_1/code.html` | **仪表盘 / 首页** | `dashboard` | （h2：我的资金账户 / 收支趋势走势图 / 支出分类构成） | **P02** | 第一阶段 | 含 Top 5、月度收支、近 30 天趋势等关键词 |
| `stitch_/_2/code.html` | **账目列表 / 账目明细** | `transactions` | （h2：筛选 + 列表） | **P03** | 第一阶段 | 含筛选 / 分页 / 月度 / 近 30 天；与 `账目明细`同义 |
| `stitch_/_3/code.html` | **新增 / 编辑账目 / 快速记账** | `new-entry` | 快速记账工作台 | **P04** | 第一阶段 | 设计稿把"新增账目"和"编辑账目"合并为同一工作台（弹窗或抽屉式），与 REQUIREMENTS §7.3 一致 |
| `stitch_/_6/code.html` | **分类管理 / 分类设置** | `categories` | 分类设置 | **P05** | 第一阶段 | 设计用"设置"措辞，需求用"管理"，**含义相同** |
| `stitch_/_5/code.html` | **账户管理 / 资金账户管理** | `accounts` | 资金账户管理 | **P06** | 第一阶段 | 同上 |
| `stitch_/_9/code.html` | **标签管理** | `tags` | 标签管理 | **P07** | 第一阶段 | 命名完全一致 |
| `stitch_/_8/code.html` | **报表页 / 收支统计分析** | `reports` | 收支统计分析 | **P08** | 第一阶段 | 含分类占比、趋势、自定义筛选关键词 |
| `stitch_/_7/code.html` | **设置 / 系统偏好与账户设置** | `settings` | 系统偏好与账户设置 | **P09** | 第一阶段 | 含"修改主登录密码 / 活动终端与会话安全"模块，对应需求 §6 修改密码 + 主题切换 |
| `stitch_/_4/code.html` | **预算管理 / 月度预算规划** | `budget` | 月度预算规划 (Monthly Budget Control) | **P10** | **第二阶段** | 第一阶段只保留路由 / 空状态 / 占位说明，不实现业务 |
| `stitch_/_10/code.html` | **数据导入 / 导出 / 数据备份与迁移** | `import-export` | 数据备份与迁移 (Data Portability) | **P11** | **第二阶段** | 同上 |

### 1.1 侧边栏导航顺序（实际设计）

实际渲染顺序与需求 §7.1 略有差异，**实现时按本表为准**：

```
仪表盘 → 账目明细 → 快速记账 → 统计报表 → 账户管理 → 分类设置
→ 标签管理 → 预算管理 → 数据导入导出 → 系统设置
```

顶部栏右侧"记一笔"按钮在所有页都存在，作用等同于跳转到 P04。

### 1.2 设计稿内部不一致（需要实现时统一）

- 顶部"记一笔"按钮 `data-path`：
  - `_1` / `_2` / `_3` 使用 `new-entry`
  - `_4` / `_5` / `_6` / `_7` / `_8` / `_9` / `_10` 使用 `record`
- "预算管理" `data-path`：
  - `_1` / `_2` / `_3` / `_5` / `_6` / `_7` / `_8` / `_9` / `_10` 使用 `budgets`（复数）
  - `_4` 使用 `budget`（单数）
- 推荐实现：`record` 用于记一笔按钮、`budgets` 用于预算页路由 —— 二者命名更符合英文惯例。

---

## 二、视觉设计令牌摘要（来源：`stitch_/sovereign_ledger/DESIGN.md`）

### 2.1 颜色（CSS 变量建议名 → 实际色值）

| 角色 | 建议变量名 | 色值 | 用途 |
| --- | --- | --- | --- |
| 主色（按钮 / 头像） | `--color-primary` | `#000000` | 主按钮填充、用户头像背景 |
| 主色容器 | `--color-primary-container` | `#131b2e` | 顶部栏深色场景 |
| 次色（链接 / 焦点） | `--color-secondary` | `#2563EB`（DESIGN 文本）/ `#0051d5`（YAML） | 高亮 / 选中态 / 焦点环 / 图表主系列 |
| 次色容器 | `--color-secondary-container` | `#316bf3` | 次按钮 hover |
| 第三色（健康 / 增长） | `--color-tertiary` | `#10B981` | 增长趋势、资产正向 |
| 收入 | `--color-finance-income` | `#059669` | 收入文字与徽标 |
| 收入背景 | `--color-finance-income-bg` | `#ECFDF5` | 收入徽标底 |
| 收入描边 | `--color-finance-income-border` | `#A7F3D0` | 收入徽标边框 |
| 支出 | `--color-finance-expense` | `#E11D48` | 支出文字与徽标 |
| 支出背景 | `--color-finance-expense-bg` | `#FFF1F2` | 支出徽标底 |
| 支出描边 | `--color-finance-expense-border` | `#FECDD3` | 支出徽标边框 |
| 警示 | `--color-finance-warning` | `#D97706` | 接近预算上限 |
| 警示背景 | `--color-finance-warning-bg` | `#FFFBEB` | — |
| 警示描边 | `--color-finance-warning-border` | `#FDE68A` | — |
| **负余额** | `--color-finance-negative-balance` | `#991B1B` | 账户透支 / 预算超支；**必须配合 AlertTriangle 图标 + 文字 "Overdrawn"**，不能仅靠颜色 |
| 错误 | `--color-error` | `#ba1a1a` | 表单错误、删除等破坏性提示 |
| 画布背景 | `--color-surface-canvas` | `#F8FAFC` | 页面最底层 |
| 卡片背景 | `--color-surface-card` | `#FFFFFF` | 所有卡片表面 |
| 次级背景 | `--color-surface-subtle` | `#F1F5F9` | 输入框、徽章内部 |
| 描边（细） | `--color-border-subtle` | `#E2E8F0` | 卡片 / 表单描边 |
| 描边（粗） | `--color-border-strong` | `#CBD5E1` | hover 态、聚焦态描边 |
| 主文字 | `--color-on-surface` | `#0b1c30` | 标题、正文 |
| 次文字 | `--color-on-surface-variant` | `#45464d` | 辅助文字、表头小标签 |
| 占位 | `--color-outline` | `#76777d` | 输入占位 |

> ⚠️ **DESIGN.md 自身不一致**：
> - `primary` 在 YAML 区块为 `#000000`（Tailwind 实际渲染的"主色"——黑）；
> - "Colors > Role Allocation" 文本中描述为 `#0F172A`（深石板）。
> 实际渲染（`_1` ~ `_11` 中 `bg-primary` 实际呈黑色）以 **`#000000` 为准**。后续前端实现如要把顶部栏 / 主按钮做得更柔和，可向 `#0F172A` 靠拢，但需在 README 留变更记录。

### 2.2 字体

| 角色 | 字体 | 用途 |
| --- | --- | --- |
| 标题 / 结构性 | **Manrope** | `headline-xl` 至 `headline-sm` |
| 正文 / 表单 | **Inter** | `body-lg` / `body-md` / `body-sm` / `label-ui` |
| 数字 / 货币 | **JetBrains Mono** | `label-numeric-lg` / `md` / `sm`，必须开启 `font-variant-numeric: tabular-nums` 以对齐金额 |

### 2.3 字号层级（Tailwind 语义 → AntD / CSS）

| 语义名 | 字号 / 行高 / 字重 / 字距 | 典型场景 |
| --- | --- | --- |
| `headline-xl` | 32 / 40 / 700 / -0.02em | 报表页大标题 |
| `headline-xl-mobile` | 24 / 32 / 700 / -0.01em | 移动端同位标题 |
| `headline-lg` | 24 / 32 / 600 / -0.015em | 各页 H1 |
| `headline-md` | 20 / 28 / 600 / -0.01em | 区块小标题 |
| `headline-sm` | 16 / 24 / 600 | 卡片标题 |
| `body-lg` | 16 / 24 / 400 | 长正文 |
| `body-md` | 14 / 20 / 400 | 默认正文 |
| `body-sm` | 12 / 16 / 400 | 辅助文字 |
| `label-ui` | 12 / 16 / 600 / 0.04em（**全大写**） | 表头、按钮文字、KPI 标题 |
| `label-numeric-lg` | 22 / 28 / 600 / -0.02em | 大金额（账户余额、KPI 数值） |
| `label-numeric-md` | 14 / 20 / 500 / -0.01em | 表格金额列 |
| `label-numeric-sm` | 12 / 16 / 500 | 小金额 |

### 2.4 间距 / 圆角 / 布局常量

```
间距：  space-2xs 0.25rem (4) · xs 0.5rem (8) · sm 0.75rem (12) · md 1rem (16)
      lg 1.5rem (24) · xl 2rem (32) · 2xl 3rem (48)
圆角：  sm 0.125rem (2) · DEFAULT 0.25rem (4) · md 0.375rem (6) · lg 0.5rem (8)
      xl 0.75rem (12) · full 9999px
布局：  sidebar-width 260px · sidebar-collapsed-width 72px · topbar-height 64px
      table-row-height 48px
```

### 2.5 阴影（三层 Elevation）

| 层级 | 用途 | 阴影 |
| --- | --- | --- |
| Tier 1 | 卡片 / 表格 / KPI 容器 | `0 1px 3px 0 rgba(15,23,42,0.04), 0 1px 2px -1px rgba(15,23,42,0.02)` + 1px `border-subtle` |
| Tier 2 | hover 态 / 下拉菜单 / 筛选浮层 | `0 4px 6px -1px rgba(15,23,42,0.07), 0 2px 4px -2px rgba(15,23,42,0.05)` + 1px `border-strong` |
| Tier 3 | 模态 / 抽屉 / 对话框 | `0 20px 25px -5px rgba(15,23,42,0.12), 0 8px 10px -6px rgba(15,23,42,0.08)` + 1px `border-strong` + 半透明背板 `rgba(15,23,42,0.45)` |

### 2.6 表格

- 表头高 36 px，背景 `#F8FAFC`，下边框 `border-subtle`，字体 `label-ui`，文字 `#64748B`
- 数据行高 48 px（紧凑模式 40 px），hover 背景 `#F8FAFC`，单元格内边距 `0 16px`，行间分隔 `1px solid #F1F5F9`
- 分类徽章（Category Badge）：高 22 px，内边距 `2px 8px`，圆角 4 px，背景为该分类弱化色，文字深色

### 2.7 按钮

| 类型 | 填充 / 文字 / 描边 | hover | 高度 / 内边距 / 字体 |
| --- | --- | --- | --- |
| Primary（确认 / 记一笔） | `#0F172A` / `#FFFFFF` / `transparent` | `#1E293B` / active `#020617` | 38 px / `0 14px` / `label-ui` |
| Secondary（导出 / 筛选） | `#FFFFFF` / `#334155` / `#E2E8F0` | `#F8FAFC` + 描边 `#CBD5E1` | 38 px |
| Destructive（删除） | `#FFF1F2` / `#E11D48` / `#FECDD3` | `#FFE4E6` | 38 px |

### 2.8 表单 / 输入

- **金额输入**：固定前缀 `¥` / `$` 货币符号，字体 `label-numeric-lg`，高 48 px，背景 `#FFFFFF`，描边 `#CBD5E1`；聚焦时描边 `#2563EB` + 外环 `0 0 0 3px rgba(37,99,235,0.12)`。
- **Select / 下拉**：高 38 px，内部 chevron，placeholder 颜色 `#94A3B8`。
- 普通输入：38 px，圆角 6 px，背景 `#FFFFFF`，描边 `#E2E8F0`。
- 表单校验：失败时使用 `color-error` + `border-error` + 字段下方红色提示文本；不要用纯颜色传达错误（搭配文本）。

### 2.9 预算进度条（仅第二阶段使用，但视觉规则已确定）

| 区间 | 颜色 | 样式 |
| --- | --- | --- |
| `< 85%` | `#2563EB`（次色蓝） | 实心 |
| `85% – 99%` | `#D97706`（警示琥珀） | 实心 |
| `≥ 100%` | `#E11D48`（支出玫红） | 实心 + 条纹警示 |

> ⚠️ 与需求 §7.3 的 `80% / 100%` 阈值存在 5% 偏差（85% vs 80%），实现时需统一为 **85%**（DESIGN 优先），并在 README 留变更说明。

### 2.10 图表（ECharts）

- 配色主调：财务收入 `#059669`、财务支出 `#E11D48`、中性 `#64748B`、次色蓝 `#2563EB`。
- 字体优先 JetBrains Mono / Inter，金额使用 `tabular-nums`。
- 折线图：双系列（收入 / 支出），收入绿、支出红，线条 2 px，光滑非曲线；坐标轴 `#CBD5E1`，网格 1 px `#F1F5F9`。
- 饼图：分类占比用 Emerald / Rose / Amber 三色调色板；图例在右侧，类目过多时折叠。
- 柱状图：Top 5 支出分类，单色 `#E11D48`，数值标签 `label-numeric-md` 顶置。
- 仪表盘顶部 KPI 卡：大号 `label-numeric-lg` 数值 + `Δ` 变化徽章（`+12.4%` 用 income 色，`-4.2%` 用 expense 色）。

---

## 三、页面布局与响应式约束

### 3.1 桌面端（≥ 1024 px）

```
┌─────────────────────────────────────────────────────────┐
│  Topbar  高度 64px：Logo · 全局搜索 · 记一笔 · 主题切换 · 用户菜单 │
├──────────┬──────────────────────────────────────────────┤
│          │                                              │
│ Sidebar  │   Main Content（最大宽度无限制）              │
│ 260px    │                                              │
│ 折叠 72px│                                              │
│          │                                              │
└──────────┴──────────────────────────────────────────────┘
```

### 3.2 移动端（< 1024 px）

- 顶部栏保留，但**侧栏折叠为 Drawer**（左抽屉），由左上"汉堡"按钮触发。
- 关键断点（来自 Tailwind 类）：`md=768` / `lg=1024` / `xl=1280`。验证需求 §10 的 `≤ 375 px` 时，需在 `< sm` 断点额外处理：
  - 表格转为"卡片视图"或允许横向滚动（带阴影提示可滑）。
  - 数字与金额仍保留 `tabular-nums`，避免抖动。
  - 表单内边距由 16 px 改为 12 px。
- 顶部栏的"搜索 + 记一笔 + 通知 + 用户菜单"在 < sm 下应折叠 / 改为图标。

### 3.3 字体加载

设计稿使用 Google Fonts：`Manrope` + `Inter` + `JetBrains Mono` + `Material Symbols Outlined`。生产环境应本地化字体或使用 `@fontsource/*` 包，避免 GDPR / 网络抖动问题。

### 3.4 图标

`Material Symbols Outlined`（Google）统一线性风格；Ant Design 自带的 `@ant-design/icons` 仅在 AntD 组件内部使用，不与 Material Symbols 混排。如需统一图标库，应二选一并保持一致。

---

## 四、与 `REQUIREMENTS.md` 的潜在冲突 / 待确认

> 实现阶段如发现冲突，先暂停、报告，再决定走设计还是走需求（按 §Z.4 修订流程）。

| # | 主题 | DESIGN / Stitch 现状 | REQUIREMENTS 现状 | 建议处理 |
| --- | --- | --- | --- | --- |
| C1 | 视觉栈 | **Tailwind CSS** 类名（`bg-surface-canvas font-body-md ...`） | 必须使用 **Ant Design 5** | 二者并存：AntD 提供组件 / 主题令牌，Tailwind（或 CSS Modules / 内联 `style`）负责布局、间距、令牌映射。或采用 AntD 的 ConfigProvider + 自定义 token + CSS 变量。**不要硬替换**。 |
| C2 | "primary" 颜色 | `#000000`（YAML 实际）+ `#0F172A`（文本） | 未锁定具体主色 | 以 `#000000` 为渲染基准；如改为 `#0F172A` 需 README 留变更。 |
| C3 | 预算进度条阈值 | 85% / 100% | 80% / 100% | 以 **85%** 为准（DESIGN 优先），README 留变更。 |
| C4 | 仪表盘"首次创建账户"引导卡 | `_1` 未见独立引导卡（顶部即月度 KPI） | **§5.6 v1.2 强制**：无可用账户时仪表盘顶部出现"创建你的第一个账户"卡 | 实现时在仪表盘组件顶部按"是否无任何 enabled 账户"做条件渲染，引导卡样式可参考 `_1` 的 Tier 1 卡片。 |
| C5 | 负余额视觉 | `#991B1B` + `AlertTriangle` 图标 + 文字 "Overdrawn" | "红色 / 警示色呈现，但不作为业务校验错误" | 完全一致。 |
| C6 | 顶部"记一笔"按钮 `data-path` | 设计稿在 `new-entry` 与 `record` 间摇摆 | 未约定路径名 | 统一为 `record`（更符合英文习惯），路由 `/transactions/new`。 |
| C7 | "预算管理" 路由 `data-path` | `budgets`（多数）/ `budget`（_4） | 未约定 | 统一为 `budgets`，路径 `/budgets`。 |
| C8 | 账目列表筛选 UI | `_2` 顶部含"时间预设 + 类型 + 筛选" | §7.4 强制完整筛选条（时间预设 / 类型 / 账户 / 分类 / 标签 / 金额 / 关键字） | `_2` 设计稿可能未含全部控件，实现需按需求补全。 |
| C9 | 标签去重与 ≤ 10 | 未在视觉上体现 | §3.3 / §5.4 强约束 | 前端表单层做去重 + 提示。 |
| C10 | 未来日期账目 | 未在视觉上体现 | §3.3 / §5.4 强约束 | 日期选择器 `disabledDate` 禁用今天之后。 |
| C11 | "记录"页路由命名 | `_3` 使用 `new-entry` | §7.2 编号为 P04 "新增 / 编辑账目（弹窗或抽屉）" | 实现为"列表页内嵌抽屉"形式，路由仍走 `/transactions`，新增走 `/transactions/new`，编辑走 `/transactions/:id/edit`。 |

---

## 五、后续 React 实现注意事项

> 这些是写代码前要决定的硬约束；本阶段**不实现**，仅备忘。

1. **样式策略**：AntD `ConfigProvider` + `theme.token` + CSS 变量层。
   - AntD 自带组件：直接走 token。
   - 布局 / 间距 / 颜色映射：CSS 变量（`--color-*` / `--space-*`）。
   - 字体：使用 `@fontsource/manrope` `@fontsource/inter` `@fontsource/jetbrains-mono` + `material-symbols`。
2. **图标库二选一**：建议主体用 `@ant-design/icons`，少数需要 Material Symbols 风格处本地 SVG，避免混排。
3. **路由结构**：
   ```
   /login                      → P01（_11）
   /                           → P02 仪表盘（_1）
   /transactions               → P03 列表（_2） + P04 抽屉
   /transactions/new           → P04 新增
   /transactions/:id/edit      → P04 编辑
   /categories                 → P05（_6）
   /accounts                   → P06（_5）
   /tags                       → P07（_9）
   /reports                    → P08（_8）
   /settings                   → P09（_7）
   /budgets                    → P10（_4，第二阶段占位）
   /import-export              → P11（_10，第二阶段占位）
   ```
4. **状态层**：
   - 服务端状态 → TanStack Query（按资源拆 `useTransactions` / `useAccounts` 等）。
   - 客户端状态（Access Token、UI 主题、筛选预设）→ Zustand。
   - 表单 → AntD `Form` + `useForm`，配合 `class-validator` 后端 DTO 做双校验。
5. **图表**：ECharts（按需求），仅在仪表盘、报表、预算页使用。
6. **可访问性**：
   - 颜色对比度 ≥ 4.5:1（正文）、3:1（大字号）。
   - 负余额必须带 `AlertTriangle` 图标 + "Overdrawn / 已透支"文字。
   - 收入 / 支出徽章除颜色外，必须有 `+` / `-` 前缀。
7. **375 px 检查**：在每个第一阶段页面交付前，必须手动 / 用 Playwright 在 375 px 宽度下截屏验证无横向溢出。

---

## 六、待你确认 / 决定的事项

> 这些都不阻塞阶段 1 开始，但建议在阶段 4 前给出答复。

- [ ] **C2**：主色到底用 `#000000`（DESIGN YAML / 当前渲染）还是 `#0F172A`（DESIGN 文本描述）？
- [ ] **C3**：预算阈值用 80%（需求）还是 85%（设计）？
- [ ] **C6 / C7**：路由命名偏好（`record` vs `new-entry` / `budgets` vs `budget`）？
- [ ] **C1**：是否允许 Tailwind 与 AntD 并存？还是只用 AntD + CSS 变量？后者工作量更大但更"正统"。

---

## 七、本文件元信息

- 创建时间：2026-09-09
- 阶段归属：阶段 0.5（设计基线核对）
- 不修改：`REQUIREMENTS.md`、`STITCH_PROMPT.md`、`stitch_/` 原始文件
- 下一步：等待用户确认阶段 0.5，再进入阶段 1（基础架构）
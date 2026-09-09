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
| **主色（按钮 / 头像）** | `--color-primary` | **`#0F172A`** ⭐ 最终基线 | 主按钮填充、用户头像背景 |
| 主色容器 | `--color-primary-container` | `#131b2e` | 顶部栏深色场景 |
| 主色 hover | `--color-primary-hover` | `#1E293B` | Primary按钮 hover |
| 主色 active | `--color-primary-active` | `#020617` | Primary按钮 active |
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

> ✅ **最终决策（已审核）**：以 **`#0F172A`** 为正式基线，**不采用** `DESIGN.md` YAML 中的 `#000000`。
> - 原因：`#0F172A` 与 `DESIGN.md` 文字描述、需求 §10 的"专业克制风格"一致，避免纯黑造成视觉过重。
> - `--color-primary` 落地值 `#0F172A`，hover `#1E293B`，active `#020617`（取自 §2.7 按钮表）。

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
| `< 80%` | `#2563EB`（次色蓝） | 实心 |
| `80% – 99%` | `#D97706`（警示琥珀） | 实心 |
| `≥ 100%` | `#E11D48`（支出玫红） | 实心 + 条纹警示 |

> ✅ **最终决策（已审核）**：阈值以 **`REQUIREMENTS.md` §7.3** 为准 —— **80%** 黄色预警、**≥100%** 红色超支。
> 不采用 DESIGN 稿中的 85% 阈值。预算属于第二阶段，正式开发时也必须遵守 80% / 100%。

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

## 四、与 `REQUIREMENTS.md` 的冲突最终决策（已审核）

> **优先级规则**：`REQUIREMENTS.md`（v1.2 冻结） > Stitch 设计稿。
> 设计稿与需求文档不一致时，**以需求为准**；本节结论即最终实现约定，不再二次争议。

| # | 主题 | **最终决策**（已审核） |
| --- | --- | --- |
| **C1** | 视觉栈 | **不引入 Tailwind**。Stitch HTML 仅作视觉参考，**不复制**。正式前端栈固定为 **React + Vite + TypeScript + Ant Design 5 + CSS 变量**。布局用 AntD `Layout` + `ConfigProvider` + `theme.token`，颜色与间距用 CSS 变量（见 §2）。 |
| **C2** | 主色 | `--color-primary = #0F172A` ⭐ **最终基线**。hover `#1E293B`、active `#020617`。**不采用** `DESIGN.md` YAML 中的 `#000000`。 |
| **C3** | 预算阈值 | **80%** 黄色预警 / **≥100%** 红色超支 ⭐ **最终基线**。**不采用** DESIGN 稿的 85%。预算属第二阶段，开发仍须遵守 80% / 100%。 |
| **C4** | 仪表盘引导卡 | **必须按 REQUIREMENTS §5.6 实现**"创建你的第一个账户"引导卡：当前用户**无任何可用账户**（`enabled = true` 且未软删）时，仪表盘顶部展示该卡 + 跳转按钮 → `/accounts`；**至少一个可用账户后自动隐藏**。 |
| **C5** | 负余额 | 保留 DESIGN 稿的警示图标 + 文字表达，但**中文界面用"已透支"或"余额为负"，不要显示英文 "Overdrawn"**。颜色 `#991B1B` + `AlertTriangle` 图标 + 文字三者缺一不可，**不能仅靠颜色**。 |
| **C6** | 记一笔路由 | **`/transactions/new`** ⭐（实现约定） |
| **C7** | 预算管理路由 | **`/budgets`** ⭐（实现约定） |
| **C8** | 账目筛选 | **必须按 REQUIREMENTS §5.5 / §7.4 补齐完整筛选**：时间范围 + 收支类型 + 账户 + 分类 + 标签 + 金额区间 + 备注关键字。**不得为复刻截图而删减需求项**。 |
| **C9** | 标签 ≤10 / 去重 | 前后端**都必须校验**：单笔账目最多 10 个标签、标签不可重复。前端表单层做去重 + 提示，后端 DTO 二次校验。 |
| **C10** | 未来日期 | **不允许录入**。前端 `DatePicker.disabledDate(d => d.isAfter(dayjs(), 'day'))`；后端 DTO + Service 二次校验 `date <= today`。 |
| **C11** | 账目编辑路由 | **`/transactions/:id/edit`** ⭐（实现约定）；新增 `/transactions/new`；列表 `/transactions`。返回列表后筛选条件与列表数据须能正确刷新（缓存 invalidation + URL query 同步）。 |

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
6. **可访问性 & 中文状态文案**（最终）：
   - 颜色对比度 ≥ 4.5:1（正文）、3:1（大字号）。
   - 负余额：颜色 `#991B1B` + `AlertTriangle` 图标 + 中文文案 **"已透支"** / **"余额为负"**。**不要使用英文 "Overdrawn"**。
   - 收入徽章：颜色 `#059669` + 前缀 **`+¥`** + 中文"收入"。
   - 支出徽章：颜色 `#E11D48` + 前缀 **`-¥`** + 中文"支出"。
   - 预算进度条：`< 80%` 蓝、`80%–99%` 琥珀（含文案"接近上限"）、`≥ 100%` 玫红（含文案"已超支"）。
7. **375 px 检查**：在每个第一阶段页面交付前，必须手动 / 用 Playwright 在 375 px 宽度下截屏验证无横向溢出。

---

## 六、已审核决策（取代原"待你确认"区块）

✅ 以下决策已在阶段 0.5 报告审核时确定，本节作为最终基线存档：

| 项 | 最终值 | 备注 |
| --- | --- | --- |
| 主色（`--color-primary`） | **`#0F172A`** | 替代 DESIGN YAML 的 `#000000` |
| 预算阈值 | **80% / 100%** | 替代 DESIGN 稿的 85% |
| 视觉栈 | **React + AntD 5 + CSS 变量**（不引入 Tailwind） | Stitch HTML 仅作视觉参考 |
| 路由：新增账目 | **`/transactions/new`** | |
| 路由：编辑账目 | **`/transactions/:id/edit`** | |
| 路由：预算管理 | **`/budgets`** | |
| 负余额中文文案 | **"已透支" / "余额为负"** | 不使用英文 "Overdrawn" |
| 优先级 | **`REQUIREMENTS.md` > Stitch 设计稿** | 冲突时以需求为准 |

---

## 七、本文件元信息

- 创建时间：2026-09-09
- 最近修订：2026-09-09（v0.5.1：写入冲突最终决策）
- 阶段归属：阶段 0.5（设计基线核对）
- 不修改：`REQUIREMENTS.md`、`STITCH_PROMPT.md`、`stitch_/` 原始文件
- 下一步：阶段 1（基础架构 — 后端骨架 + 前端骨架）
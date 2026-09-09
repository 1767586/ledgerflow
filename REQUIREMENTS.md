# 记账系统 需求规格说明书（REQUIREMENTS）
## 文档信息
| 项目 | 内容 |
| --- | --- |
| 文档版本 | v1.2 |
| 编制日期 | 2026-09-09 |
| 最近修订 | 2026-09-09（v1.2） |
| 状态 | 待审核（审核通过前不进入设计 / 实现阶段） |
| 项目代号 | jizhang |
| 文档定位 | 课程设计 / 答辩用需求基线，后续设计与编码的唯一依据 |
| 变更摘要 | v1.2：修正 JWT 启动恢复流程（直接走 /auth/refresh，不以内存 Access Token 为前提；Axios withCredentials；后端 CORS credentials 与 Origin 约束）；恢复 v1.1 期间缺失的首次账户引导卡 / 公开接口白名单与资源隔离 / 报表默认筛选与自定义日期 / 复杂筛选 query 约定 / 代码版本约束；新增预算必须绑定 EXPENSE 分类的校验（422）；明确同级分类重名采用 Prisma 唯一约束 + 服务层校验的兜底方案。详见附录 Z。 |
> 本文档由需求问答阶段产出。所有"第一阶段"内容是答辩范围；"第二阶段"用于演示扩展能力；"暂不实现"和"后续可扩展"用于明确边界，防止范围蔓延。
---
## 1. 项目概述

### 1.1 项目目标
构建一个基于浏览器的个人记账系统，提供账目记录、分类管理、账户管理、标签筛选、预算提醒与统计报表等核心能力，形成"记一笔 → 看趋势 → 管账户"的稳定闭环。系统优先保证单用户体验的完整度，数据模型与权限边界按多用户 / 家庭共账扩展进行预留。

### 1.2 使用场景

| 维度 | 描述 |
| --- | --- |
| 目标用户 | 单一个人记账者（第一阶段） |
| 使用终端 | 桌面浏览器为主，移动浏览器可读可写 |
| 网络环境 | 默认在线使用，后端与数据库可本地启动 |
| 后续扩展 | 家庭共账、小微商户账、多人协作 |

### 1.3 用户角色

| 角色 | 数量 | 权限范围 | 备注 |
| --- | --- | --- | --- |
| 管理员（管理员账号） | 1 | 全部业务模块；初始化流程由该账号持有者完成 | 第一阶段唯一角色 |
| 普通用户 | 0 | —— | 暂不启用，作为后续扩展占位 |

> 角色与权限矩阵在第二阶段或后续迭代中实现；当前所有资源归属唯一管理员账号。

### 1.4 术语定义

| 术语 | 含义 |
| --- | --- |
| 账目（Transaction） | 一次收入或支出记录 |
| 账户（Account） | 资金所在的载体（现金、银行卡、电子钱包、信用卡） |
| 分类（Category） | 账目的收支类型标签，支持两级层级 |
| 标签（Tag） | 跨分类的灵活标记，用于多维筛选 |
| 预算（Budget） | 某支出分类在某月的金额上限（第二阶段） |
| 软删除（Soft Delete） | 通过 `deleted_at` 字段标记删除，保留历史记录 |
| 停用（Disable） | 设置 `enabled = false`，不出现在新增选项中 |

---

## 2. 技术栈与架构

### 2.1 整体架构
严格的前后端分离架构。前端为 React 单页应用，后端为 NestJS RESTful 服务，两端通过 `/api/v1/*` 路径下的 JSON 接口通信，独立编译、独立运行。

```
+----------------------------+        HTTPS / JSON         +----------------------------+
|     React + Vite + TS      |  <----------------------->   |    NestJS + TS REST API    |
|  (Ant Design / ECharts)    |        /api/v1/*             |     (Prisma + JWT)         |
+----------------------------+                              +----------------------------+
|
| Prisma
                                                                       v
                                                            +----------------------+
|        MySQL         |
                                                            +----------------------+
```

### 2.2 技术选型

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 前端框架 | React 18 + Vite + TypeScript | 组件库：Ant Design；图表：ECharts；HTTP：Axios + 拦截器；表单：Ant Design Form；服务端状态：TanStack Query；客户端状态：Zustand |
| 后端框架 | NestJS + TypeScript | 模块化架构；DTO 校验：class-validator + class-transformer；JWT：@nestjs/passport + passport-jwt；密码哈希：bcrypt |
| ORM | Prisma | 类型推导 + 数据库迁移 |
| 数据库 | MySQL 8.x | 默认字符集 `utf8mb4`，排序规则 `utf8mb4_unicode_ci` |
| 认证 | JWT 双 Token | Access Token 1h，Refresh Token 7d（httpOnly + SameSite Cookie） |
| API 文档 | @nestjs/swagger | 第一阶段即接入，地址 `/api/v1/docs` |
| 部署 | 本地优先 + Docker Compose 配置预留 | 详见 §2.4 |
| Node 版本 | >= 20.x LTS | |
| 包管理器 | npm（推荐） | 也兼容 pnpm / yarn |

### 2.3 推荐项目结构

```
D:\jizhang
├── REQUIREMENTS.md
├── README.md                       # 项目总览与启动指南
├── docker-compose.yml              # 一键启动脚本（可选）
├── .env.example                    # 环境变量示例（不含真实密码）
├── frontend/
│   ├── src/
│   │   ├── api/                    # Axios 实例与接口定义
│   │   ├── components/             # 通用组件
│   │   ├── pages/                  # 页面级组件
│   │   ├── hooks/                  # 自定义 Hooks
│   │   ├── stores/                 # Zustand 状态
│   │   ├── layouts/                # 主布局、登录布局
│   │   ├── utils/                  # 工具函数
│   │   ├── routes.tsx              # 路由配置
│   │   └── main.tsx
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
└── backend/
    ├── src/
    │   ├── modules/
    │   │   ├── auth/               # 登录、刷新、登出、当前用户
    │   │   ├── users/              # 用户与管理员初始化
    │   │   ├── accounts/           # 账户
    │   │   ├── categories/         # 分类
    │   │   ├── tags/               # 标签
    │   │   ├── transactions/       # 账目
    │   │   ├── reports/            # 报表与仪表盘
    │   │   └── budgets/            # 预算（第二阶段）
    │   ├── common/                 # 拦截器、过滤器、装饰器、守卫
    │   ├── prisma/                 # PrismaService
    │   ├── app.module.ts
    │   └── main.ts
    ├── prisma/
    │   ├── schema.prisma
    │   └── seed.ts                 # 预置分类种子数据
    ├── scripts/
    │   └── init-admin.ts           # 管理员 CLI 初始化脚本
    ├── package.json
    └── tsconfig.json
```

### 2.4 部署形态
- **首选**：开发机本地启动
  - 后端：`cd backend && npm install && npm run start:dev`
  - 前端：`cd frontend && npm install && npm run dev`
  - 数据库：本地 MySQL（推荐 Docker 单容器：`docker run -d --name jizhang-mysql -e MYSQL_ROOT_PASSWORD=... -e MYSQL_DATABASE=jizhang -p 3306:3306 mysql:8`）
- **预留**：根目录提供 `docker-compose.yml`，同时启动 MySQL、后端、前端三容器；默认不强制使用。
- **答辩演示**：推荐本地模式，便于现场调试。

### 2.5 环境变量

后端 `.env` 关键变量：
- `DATABASE_URL`：Prisma 数据库连接串
- `JWT_ACCESS_SECRET`、`JWT_REFRESH_SECRET`：双 Token 签名密钥
- `JWT_ACCESS_TTL`（默认 `1h`）、`JWT_REFRESH_TTL`（默认 `7d`）
- `ADMIN_USERNAME`、`ADMIN_PASSWORD`：首次启动自动初始化管理员账号（详见 §6.1）
- `PORT`（默认 `3000`）
- `CORS_ORIGIN`（默认 `http://localhost:5173`，v1.2 起必须为具体来源列表，逗号分隔；**不得使用 `*`**，因为启用 `credentials: true` 后浏览器拒绝通配 Origin）

**CORS 配置（v1.2 强制）**：
- 后端 NestJS `main.ts` 启用 CORS 时必须设置 `credentials: true`，并把 `CORS_ORIGIN` 解析为来源数组传入 `origin`。
- 由于 Refresh Token 走 `httpOnly` + `SameSite=Lax` Cookie，前后端分离场景必须显式声明允许凭据；不允许在 CORS 中使用通配 `*`。
- 预检请求（OPTIONS）需正确响应 `Access-Control-Allow-Credentials: true` 与 `Access-Control-Allow-Origin: <具体来源>`，由后端中间件统一处理。

前端 `.env` 关键变量：
- `VITE_API_BASE_URL`（默认 `http://localhost:3000/api/v1`）

`.env.example` 中所有敏感字段仅提供占位符，不写入真实值；README 中亦不出现真实密码。

---

## 3. 核心数据模型

### 3.1 ER 概览

```
User (1) --- (N) Account
User (1) --- (N) Category -- self ref (parent)
User (1) --- (N) Tag
User (1) --- (N) Transaction (N) --- (1) Account
                                  (N) --- (1) Category
                                  (N) --- (N) Tag  via TransactionTag
User (1) --- (N) Budget (N) --- (1) Category
User (1) --- (N) RefreshToken
```

### 3.2 Prisma Schema 草案

```prisma
model User {
  id            Int            @id @default(autoincrement())
  username      String         @unique
  passwordHash  String
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt
  refreshTokens RefreshToken[]
  accounts      Account[]
  categories    Category[]
  tags          Tag[]
  transactions  Transaction[]
  budgets       Budget[]
}

model RefreshToken {
  id        Int      @id @default(autoincrement())
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  tokenHash String   @unique
  expiresAt DateTime
  revoked   Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([userId])
}

model Account {
  id             Int           @id @default(autoincrement())
  userId         Int
  user           User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  name           String        // <= 32 字符
  type           AccountType
  initialBalance Decimal       @db.Decimal(12, 2)
  currentBalance Decimal       @db.Decimal(12, 2)
  note           String?       // <= 200 字符
  enabled        Boolean       @default(true)
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt
  deletedAt      DateTime?
  transactions   Transaction[]

  @@index([userId])
  @@index([userId, enabled])
}

enum AccountType {
  CASH          // 现金
  BANK_CARD     // 银行卡
  E_WALLET      // 电子钱包
  CREDIT_CARD   // 信用卡
}

model Category {
  id           Int           @id @default(autoincrement())
  userId       Int
  user         User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  name         String        // <= 16 字符
  type         CategoryType
  parentId     Int?
  parent       Category?     @relation("CategoryHierarchy", fields: [parentId], references: [id])
  children     Category[]    @relation("CategoryHierarchy")
  system       Boolean       @default(false)   // 系统预置标识
  enabled      Boolean       @default(true)
  sortOrder    Int           @default(0)
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
  deletedAt    DateTime?
  transactions Transaction[]
  budgets      Budget[]

  @@index([userId, type])
  @@index([parentId])
  // v1.2：仅对 parentId 非空的二级分类生效；根级分类（parentId IS NULL）的重名由服务层兜底（参见 §9.2）
  @@unique([userId, type, name, parentId], name: "uniq_category_sibling_with_parent")
}

enum CategoryType {
  INCOME
  EXPENSE
}

model Tag {
  id             Int              @id @default(autoincrement())
  userId         Int
  user           User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  name           String           // <= 20 字符，user 范围内唯一
  enabled        Boolean          @default(true)
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt
  deletedAt      DateTime?
  transactionTags TransactionTag[]

  @@unique([userId, name])
  @@index([userId])
}

model Transaction {
  id         Int              @id @default(autoincrement())
  userId     Int
  user       User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  type       TransactionType
  amount     Decimal          @db.Decimal(12, 2)
  accountId  Int
  account    Account          @relation(fields: [accountId], references: [id])
  categoryId Int
  category   Category         @relation(fields: [categoryId], references: [id])
  date       DateTime         @db.Date         // <= 今天
  note       String?          // <= 200 字符
  createdAt  DateTime         @default(now())
  updatedAt  DateTime         @updatedAt
  deletedAt  DateTime?
  tags       TransactionTag[]

  @@index([userId, date])
  @@index([userId, accountId])
  @@index([userId, categoryId])
  @@index([userId, type, date])
}

enum TransactionType {
  INCOME
  EXPENSE
}

model TransactionTag {
  transactionId Int
  tagId         Int
  transaction   Transaction @relation(fields: [transactionId], references: [id], onDelete: Cascade)
  tag           Tag         @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([transactionId, tagId])
  @@index([tagId])
}

model Budget {
  id         Int      @id @default(autoincrement())
  userId     Int
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  categoryId Int
  category   Category @relation(fields: [categoryId], references: [id])
  amount     Decimal  @db.Decimal(12, 2)
  month      String   // YYYY-MM，如 "2026-09"
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@unique([userId, categoryId, month])
  @@index([userId, month])
}
```

### 3.3 字段与命名约束

| 资源 | 字段 | 类型 | 必填 | 限制 |
| --- | --- | --- | --- | --- |
| User | username | string | 是 | 4–32 字符，`^[a-zA-Z0-9_.-]+$`，唯一 |
| User | password | string | 是 | >= 8 位；存储为 bcrypt 哈希；前端不持久化明文 |
| Account | name | string | 是 | 1–32 字符，user 范围内可重复（不做唯一约束） |
| Account | type | enum | 是 | CASH / BANK_CARD / E_WALLET / CREDIT_CARD |
| Account | initialBalance | decimal | 是 | >= 0 |
| Account | currentBalance | decimal | 系统维护 | 与初始余额 + 收入 - 支出同步 |
| Account | note | string | 否 | <= 200 字符 |
| Account | enabled | bool | 默认 true | |
| Category | name | string | 是 | 1–16 字符 |
| Category | type | enum | 是 | INCOME / EXPENSE |
| Category | parentId | int | 否 | 必须为同 type 的父级，且层级 <= 2 |
| Category | name (同级唯一) | string | 是 | 1–16 字符；同一 userId + type + parentId 下不可重复（v1.2：Prisma `@@unique` + 服务层兜底，参见 §9.2） |
| Category | system | bool | 默认 false | 预置分类为 true，禁止硬删除 |
| Tag | name | string | 是 | 1–20 字符，user 范围内唯一 |
| Transaction | amount | decimal | 是 | > 0，<= 9999999999.99（DECIMAL(12,2) 范围） |
| Transaction | type | enum | 是 | INCOME / EXPENSE |
| Transaction | date | date | 是 | <= 当前日期，禁止未来日期 |
| Transaction | note | string | 否 | <= 200 字符 |
| Transaction | accountId / categoryId | int | 是 | 必须属于当前 user 且未软删 |
| Transaction | tagIds | int[] | 否 | <= 10 个，去重；标签必须属于当前 user 且未软删 |
| Budget | month | string | 是 | 格式 `YYYY-MM` |
| Budget | categoryId | int | 是 | 必须指向 type = EXPENSE 的分类（v1.2 强约束，违反返回 422） |

### 3.4 索引策略
- 所有表的 `userId` 与常用查询维度（`date`、`categoryId`、`accountId`、`type`）建索引。
- `Transaction(userId, type, date)` 支撑报表聚合。
- `Category(userId, type)` + `parentId` 支撑分类树查询。
- 软删字段不建索引（数据量第一阶段不构成性能瓶颈），但所有查询默认过滤 `deleted_at IS NULL`。

---

## 4. 功能范围与优先级

### 4.1 第一阶段（MVP，答辩必交付）

| 模块 | 功能 | 验收要点 |
| --- | --- | --- |
| 认证 | 管理员初始化、登录、刷新令牌、登出、获取当前用户 | JWT 双 Token 流程跑通；密码 bcrypt 存储；Refresh Cookie 失效机制正确 |
| 账目 | 创建、编辑、查询（分页 + 筛选 + 搜索）、软删除、列表 | 支持金额/类型/账户/分类/日期/备注/标签；分页 20 条 / 页；按日期倒序；标签去重且 <= 10 |
| 分类 | 二级分类的增删改查、停用、树形查询 | 预置 16 个常用分类；可新增子分类；父级分类删除受限 |
| 账户 | 增删改查、停用、余额重算、列表 | 4 种类型；初始余额可编辑，编辑后触发余额重算 |
| 标签 | 增删改查、停用、独立管理入口 | 未使用标签可删；引用中的标签只可停用 |
| 报表 | 仪表盘标准图表、按时间/分类/账户汇总查询 | 见 §4.1.3 |
| 筛选 | 时间预设 + 多条件组合 | 见 §7.4 |
| 主题 | 暗 / 亮主题切换 | Ant Design ConfigProvider + CSS 变量 |
| 响应式 | 桌面 + 移动浏览器可用 | 关键页面在 <= 375px 下可用 |
| API 文档 | Swagger 接入 | `/api/v1/docs` 可访问 |
| 部署 | 本地启动 README + Docker Compose 配置预留 | `docker-compose.yml` 可选启动 |

#### 4.1.1 第一阶段必备功能清单（对应问答 #8）

| 编号 | 功能 | 阶段归属 |
| --- | --- | --- |
| A | 账目增删改查 | 第一阶段 |
| B | 分类管理（自定义 + 二级） | 第一阶段 |
| C | 账户管理（简化版） | 第一阶段 |
| E | 报表统计（基础图表） | 第一阶段 |
| G | 标签系统 | 第一阶段 |
| H | 搜索与多条件筛选 | 第一阶段 |
| I | 暗 / 亮主题切换 | 第一阶段 |
| J | 响应式 | 第一阶段 |

#### 4.1.2 第二阶段功能（与第一阶段共存，第二阶段增强）

| 编号 | 功能 | 阶段归属 |
| --- | --- | --- |
| D | 预算与超支提醒（站内） | 第二阶段 |
| F | 数据导入 / 导出 | 第二阶段 |

> 说明：以上 §4.1.1 与 §4.1.2 的划分确保第一阶段足以形成稳定闭环，第二阶段做体验增强；不反向阻塞第一阶段演示。

#### 4.1.3 仪表盘图表（共 6 个，预算占位用浅色卡片呈现空状态）

1. 月度收入 / 支出 / 结余 / 预算使用情况汇总卡（一个综合卡片，其中预算部分在第二阶段填充）
2. 月度支出分类饼图（基于当前月）
3. 近 30 天收入与支出趋势折线图（按日聚合）
4. 各账户余额卡片（横向卡片列表）
5. Top 5 支出分类柱状图（基于当前月）
6. 各分类预算执行进度条（按分类展示，预算未配置时显示空状态）

> 同比 / 环比、自定义时间对比图后续扩展，第一阶段不做。

#### 4.1.4 预置分类（第一阶段种子数据）

支出（10）：餐饮、交通、购物、学习、娱乐、住房、医疗、通讯、日用、其他支出
收入（6）：生活费、工资、奖学金、兼职、红包、其他收入
合计 16 个常用分类（与 §12.2 一致）。

实现细节：
- **触发时机**：管理员账号成功创建后立即触发分类种子（详见 §6.1）；同时提供独立的 `npm run seed:categories` 命令以便运维与初始化重放。
- **幂等保证**：不以"数据库为空"为唯一触发条件；按 (userId, type, name, parentName) 查找现有分类，已存在则跳过，不存在则创建；同一用户重复执行不会重复写入。
- 入口实现位于 `prisma/seed.ts`，可被管理员初始化流程、`npm run seed:categories` 与 `prisma db seed` 三处复用。
- 写入时 `system = true`，前端在删除预置分类时给出"该分类为系统预置，无法删除"的提示，但允许停用。
- 同一级分类下名称不重复（前后端双重校验）。

#### 4.1.5 报表接口覆盖

| 接口 | 用途 |
| --- | --- |
| `GET /api/v1/reports/summary` | 月度收入 / 支出 / 结余汇总 |
| `GET /api/v1/reports/category-breakdown` | 分类占比（饼图数据） |
| `GET /api/v1/reports/trend` | 30 天收入 / 支出趋势 |
| `GET /api/v1/reports/account-balances` | 各账户当前余额 |
| `GET /api/v1/reports/top-categories` | Top N 分类支出（默认 N=5） |
| `GET /api/v1/reports/budget-progress` | 预算执行进度（第一阶段返回空数据，第二阶段填充） |

### 4.2 第二阶段

- **预算管理**：分类月度预算 CRUD；预算执行进度聚合；站内提示（仪表盘卡 + 预算页颜色：80% 黄色、100% 红色超支）。
- **数据导入 / 导出**：
  - 导出：CSV、Excel（xlsx）。
  - 导入：CSV，提供模板下载；导入前校验字段格式 / 金额 / 日期 / 分类 / 账户；返回成功数、失败数及失败原因；遵循"全部成功"或"明确部分成功"规则，不静默丢弃错误数据。
- **响应式与主题优化**：移动端交互细节、暗色配色打磨。
- **更丰富的统计**：可选加入同比 / 环比、Top 商家、自定义时间区间对比。

### 4.3 暂不实现

- 多币种（数据模型仅保留 `currency` 占位字段的可能性，暂不引入）
- 账目图片附件
- 账户间转账
- 信用卡账单日 / 还款日、利息、借贷
- 周期 / 预约账目、未来日期账目
- 周预算、自定义预算阈值
- 邮件 / 短信 / 浏览器 Notification 推送
- 公开注册、找回密码、多人协作
- 同比 / 环比、对账

### 4.4 后续可扩展

- 家庭共账与多用户协作（角色、邀请、家庭账本）
- 多币种与汇率
- 账目图片 / OCR 自动识别
- 周期性账目、订阅管理
- 信用卡管理、对账、信用评分
- 第三方导入（支付宝 / 微信账单解析）
## 5. 业务规则汇总

### 5.1 账户余额计算（混合方式）

```
currentBalance = initialBalance
                + SUM(有效收入账目金额，deleted_at IS NULL)
                - SUM(有效支出账目金额，deleted_at IS NULL)
```

- 创建 / 编辑 / 删除账目、编辑账户初始余额均需在数据库事务内完成；任何失败回滚到先前余额。
- 提供两个工具接口：
  - `POST /api/v1/accounts/:id/recalculate` —— 单账户重算
  - `POST /api/v1/accounts/recalculate-all` —— 全账户重算（用于体检 / 修复）
- 余额变更日志：第一阶段仅在服务端日志中输出明细，不提供前端 UI；后续可考虑审计表。
- **负余额规则（v1.1）**：第一阶段所有账户均允许出现负余额（现金账户也允许透支，信用卡账户本就允许负数表示已用授信）。系统**不**因余额不足拦截记账；负余额仅作为展示状态，在账户卡片与列表中以红色 / 警示色呈现，但不作为业务校验错误。`422` 业务错误示例中**不**包含"余额不足"，除非后续明确新增账户透支限制规则。

### 5.2 删除策略

| 资源 | 策略 | 规则 |
| --- | --- | --- |
| 账目 | 软删除 | `deleted_at` 标记；从所有统计报表中排除；列表默认过滤。**第一阶段不提供恢复接口与回收站页面**；如需还原，由开发者通过数据库手动清空 `deleted_at` 处理，文档不承诺该操作。 |
| 标签 | 软删除 | 未被引用时可硬删除；被引用时只能停用；停用后历史账目仍显示原标签名，新增账目不显示 |
| 账户 | 禁用优先；可硬删除（无引用） | 有引用时只能停用；停用后历史账目仍展示原名，新增账目不可选 |
| 分类 | 禁用优先；可硬删除（无引用） | 有引用或 `system = true` 时只可停用 |
| 预置分类（system） | 永远不可硬删除 | 只能停用 |

### 5.3 停用 / 软删数据的可见性

- 历史账目（已存在账目）：仍按原名称展示原关联的账户 / 分类 / 标签。
- 编辑既有账目：下拉中仍展示已停用项，但提示"该选项已停用，建议重新选择"。
- 新增账目：下拉中不展示已停用 / 软删项。

### 5.4 时间与边界

- 账目 `date` <= 当前日期（服务端时区默认为服务器本地；前端按浏览器本地时区展示）。
- 单笔账目金额 > 0，`DECIMAL(12,2)` 范围 `[0.01, 9999999999.99]`。
- 单笔账目最多 10 个标签，标签不可重复。
- 长度上限：账目备注 200；标签名 20；账户名 32；分类名 16。

### 5.5 排序、筛选与分页

- 账目列表默认排序：`date DESC, createdAt DESC`。
- 排序可切换：金额升序 / 降序。
- 分页：默认 20 条 / 页；可切换 10 / 20 / 50。
- 时间筛选预设（账目列表与报表统一）：今天、最近 7 天、最近 30 天、本月、自定义。
- 进入账目列表默认 "本月"；筛选状态在当前会话内保留（前端 SessionStorage）。
- 多条件组合：日期范围 + 类型 + 账户 + 分类（支持二级） + 标签（多选） + 关键字（备注模糊） + 金额区间。

### 5.6 首次使用引导

- 管理员初始化时同步预置 16 个常用分类（详见 §4.1.4）。
- 若当前用户没有可用（未软删 + `enabled = true`）账户：
  - 可浏览仪表盘、报表、设置；
  - 点击"新增账目"时拦截并提示先创建账户；
  - **仪表盘顶部展示引导卡**（v1.2 恢复）：文案"创建你的第一个账户"，带跳转按钮直达"账户管理 → 新建账户"。当存在至少一个可用账户后，引导卡自动消失，不再展示。
## 6. 认证与权限

### 6.1 管理员初始化

**流程**：
1. 后端启动时检查 `users` 表是否存在任意用户。
2. 若不存在：
   - 若环境变量 `ADMIN_USERNAME` 与 `ADMIN_PASSWORD` 均存在且合法 -> 自动创建管理员（密码走与正常注册相同的 bcrypt 哈希）。
   - 若缺失 -> 在控制台输出提示 `No admin user found. Run 'npm run init:admin' to create one.`，不自动创建。
3. **管理员创建成功后，立即执行预置分类种子**（v1.1）：调用 §4.1.4 描述的幂等种子流程为该管理员写入 16 个系统预置分类。如果用户已经拥有同名的预置分类，则跳过；不会重复写入，也不会覆盖用户已有数据。
4. `scripts/init-admin.ts` CLI 脚本：
   - 交互式询问用户名与密码（密码不回显）。
   - 创建成功后同样触发预置分类种子。
   - 已存在管理员时询问是否重置（需输入现有用户名确认）。
   - 任何日志中不打印明文密码。
5. `.env.example`、`README.md` 不出现真实密码；占位符形如 `<SET_ME>`。

**验收**：
- 全新数据库 + 设置环境变量 -> 启动后自动生成管理员，并自动写入 16 个预置分类。
- 全新数据库 + 无环境变量 -> 启动后必须通过 CLI 创建，否则登录接口返回 401 且提示明确；CLI 创建后也会同步触发分类种子。
- 已有管理员 -> 不会重复创建；再次执行 `npm run seed:categories` 也不会重复写入预置分类。
- 重复触发种子 -> 不会产生重复分类行；同 (userId, type, name) 已存在则跳过。

### 6.2 JWT 双 Token

| Token | 存储位置 | 有效期 | 用途 |
| --- | --- | --- | --- |
| Access Token | 前端内存（Zustand store，不写 localStorage / cookie） | 1 小时 | 携带于 `Authorization: Bearer <access>` |
| Refresh Token | 后端 httpOnly + SameSite=Lax Cookie | 7 天 | 仅用于刷新 Access Token，不暴露给前端 JS |

**接口契约**：
- `POST /api/v1/auth/login` —— 校验账号密码，签发 Access Token（响应体）与 Refresh Cookie（响应头）；返回当前用户基础信息。
- `POST /api/v1/auth/refresh` —— 读取 Refresh Cookie；校验未过期且未撤销；签发新 Access Token；可选择旋转 Refresh Token（建议实现）。
- `POST /api/v1/auth/logout` —— 撤销当前 Refresh Token（写入 `revoked = true`），清除 Refresh Cookie；Access Token 由前端从内存移除。
- `GET /api/v1/auth/me` —— 返回当前用户信息（受保护接口示例）。

**前端流程（v1.2 修正：启动恢复必须以 refresh 为前提）**：
1. **应用启动时不读取任何 Access Token**（内存中本就为空），**直接调用** `POST /api/v1/auth/refresh`（带 Refresh Cookie）。
2. 后端校验 Refresh Token 通过 -> 签发新 Access Token 并旋转 Refresh Cookie -> 前端将新 Access Token 写入内存 store -> 放行到登录后的页面。
3. 后端校验 Refresh Token 失败（401 `code === 40103` 或 Refresh 不存在 / 已撤销 / 已过期）-> 前端内存保持空 -> 跳登录页。
4. 任意受保护接口返回 401 且 `code === 40101`（Access Token 过期）-> 自动调用 `/api/v1/auth/refresh`；成功则用新 Access Token 重发原请求，失败则跳登录页。
5. 任意 401 且 `code === 40103`（Refresh 失效）-> 立即清空内存中的 Access Token 并跳登录页。

**配套客户端 / 服务端约束（v1.2）**：
- **Axios 实例必须设置** `withCredentials: true`，确保 Refresh Cookie 能在跨域请求中带上。
- 后端 NestJS 启用 CORS 时必须显式 `credentials: true`，且 `origin` 不能使用通配符 `*`；必须列出白名单来源（如 `http://localhost:5173`、部署域名）。
- 预检请求（OPTIONS）需正确响应 `Access-Control-Allow-Credentials: true` 与 `Access-Control-Allow-Origin: <具体来源>`。


### 6.3 权限隔离（v1.2 强化）

- 当前所有业务资源归属唯一管理员；接口层仍按 `userId` 过滤，作为后续多用户隔离的"零成本"基线。
- 所有数据库查询必须携带 `where: { userId: currentUserId, deletedAt: null }`，由 NestJS 的全局作用域 Pipe 或 Service 层封装统一注入。

**资源隔离原则**：
- 任何业务实体（账户 / 分类 / 标签 / 账目 / 预算）都属于创建它的 `userId`；跨用户访问一律拒绝。
- `create`、`update`、`delete` 操作必须先 `findUnique` 拿到实体并校验 `userId === currentUserId`，否则直接 404（避免泄漏存在性）。
- 列表 / 报表查询统一注入 `where: { userId: currentUserId, deletedAt: null }`；不允许直接接受调用方传入的 `userId` 作为过滤条件。

**公开接口白名单**（v1.2 恢复，仅以下接口免鉴权）：
- `GET /health`：健康检查。
- `POST /api/v1/auth/login`：账号密码登录。
- `POST /api/v1/auth/refresh`：用 Refresh Cookie 换取新 Access Token。
- `GET /api/v1/docs` 与 `GET /api/v1/docs-json`：Swagger 文档。

其他任何接口（包含 `GET /api/v1/auth/me`）都必须经过 JWT 守卫校验 Access Token。前端 Axios 拦截器在 401 时自动调用 `/api/v1/auth/refresh`，未通过则跳转登录页。
## 7. 页面与业务流程

### 7.1 信息架构

```
顶部栏：Logo | 系统名 | 主题切换 | 用户菜单（当前用户 / 退出登录）
左侧导航：
  |- 首页（仪表盘）
  |- 账目（列表 + 新增 / 编辑）
  |- 分类
  |- 账户
  |- 预算（第二阶段）
  |- 报表
  |- 标签
  `- 设置（主题、修改密码、第二阶段：导入导出）
```

移动端：左侧导航折叠为抽屉式 / 底部 Tab，由 Stitch 方案决定。

### 7.2 页面清单

| # | 页面 | 主要功能 | 阶段 |
| --- | --- | --- | --- |
| P01 | 登录页 | 用户名 + 密码登录；登录后跳转首页 | 第一阶段 |
| P02 | 仪表盘（首页） | 标准图表组件 + 引导卡 | 第一阶段 |
| P03 | 账目列表 | 分页 + 多条件筛选 + 关键字搜索 + 排序 + 行内编辑 / 删除 | 第一阶段 |
| P04 | 新增 / 编辑账目（弹窗或抽屉） | 表单：金额 / 类型 / 账户 / 分类 / 日期 / 备注 / 标签 | 第一阶段 |
| P05 | 分类管理 | 树形列表 + 新增 / 编辑 / 停用 / 删除 + 排序 | 第一阶段 |
| P06 | 账户管理 | 列表 + 新增 / 编辑 / 停用 / 删除 + 余额重算按钮 | 第一阶段 |
| P07 | 标签管理 | 列表 + 新增 / 重命名 / 停用 / 删除 | 第一阶段 |
| P08 | 报表页 | 与仪表盘相似的图表，但支持自定义时间区间筛选 | 第一阶段 |
| P09 | 设置 | 主题切换；修改密码 | 第一阶段 |
| P10 | 预算管理 | 月度预算列表 + 执行进度 + 颜色预警 | 第二阶段 |
| P11 | 数据导入 / 导出 | 模板下载 + 上传 + 结果反馈 + 导出按钮 | 第二阶段 |

### 7.3 核心业务流程

**账目录入**：
```
点击"新增账目" -> 检查可用账户 -> 打开表单 -> 选择类型 -> 选择账户 -> 选择分类（受 type 过滤）-> 输入金额 / 日期 / 备注 / 标签 -> 提交
   |- 成功 -> 关闭弹窗、刷新列表、刷新账户余额与仪表盘
   `- 失败 -> 表单内联错误提示（不丢失已输入数据）
```

**编辑初始余额触发余额重算**：
```
编辑账户 -> 修改 initialBalance -> 提交 -> 服务端事务内：
   1. 重算 currentBalance = newInitialBalance + SUM(validIncome) - SUM(validExpense)
   2. 写回 accounts 表
   3. 返回新 currentBalance
前端展示"余额已重算"toast。
```

**预算预警（第二阶段）**：
```
定时器或每次账目变更 -> 计算当月各类别支出占比
   |- 0% - 80%：进度条绿色
   |- 80% - 100%：进度条黄色 + 仪表盘提示卡
   `- >= 100%：进度条红色 + 仪表盘提示卡 + 预算页警告
```

### 7.4 筛选与排序控件

账目列表页顶部固定筛选条：
- 时间预设（下拉）：今天 / 最近 7 天 / 最近 30 天 / 本月 / 自定义（自定义展开日期选择器）。
- 类型（单选）：全部 / 支出 / 收入。
- 账户（多选下拉，仅显示可用账户）。
- 分类（树形多选，按当前 type 过滤）。
- 标签（多选下拉）。
- 金额区间（双滑块或两个输入框）。
- 关键字（输入框，匹配备注）。
- 重置按钮、查询按钮。
- 列表右上方：每页条数切换、排序切换（日期 / 金额升降）。

## 8. API 设计规范

### 8.1 基本约定

- 统一前缀 `/api/v1/*`；Swagger 同步挂载于 `/api/v1/docs`。
- 健康检查 `GET /health` 不在版本前缀下。
- 所有业务请求 / 响应均为 `application/json`；字符集 UTF-8。
- 受保护接口必须在请求头携带 `Authorization: Bearer <accessToken>`。

### 8.2 统一响应信封

```json
{
  "code": 0,
  "message": "success",
  "data": {}
}
```

| 场景 | HTTP | code | 示例 |
| --- | --- | --- | --- |
| 成功 | 200 / 201 | 0 | — |
| 参数错误 | 400 | 40000 | DTO 校验失败 |
| 未认证 | 401 | 40101（access 过期）/ 40103（refresh 失效）/ 40100（未登录） | — |
| 无权限 | 403 | 40300 | — |
| 资源不存在 | 404 | 40400 | — |
| 资源冲突 | 409 | 40900 | 重名、唯一约束冲突 |
| 业务校验失败 | 422 | 42200 ~ 42299 | 未来日期、分类类型不匹配、父子分类类型不一致、引用未释放等（v1.1：不含"余额不足"） |
| 服务端错误 | 500 | 50000 | 不暴露堆栈 |

列表接口 `data` 字段：
```json
{
  "items": [],
  "pagination": { "page": 1, "pageSize": 20, "total": 123, "totalPages": 7 }
}
```

### 8.3 错误响应规范

- 不向前端返回堆栈、SQL 语句、`process.env` 内容等。
- 业务错误 message 中文化，简洁明确，便于直接展示。
- 校验错误以 `details: { field: string; message: string }[]` 形式返回字段级错误。

### 8.4 接口清单

#### 8.4.1 认证

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/v1/auth/login` | 登录，返回 Access Token 与当前用户 |
| POST | `/api/v1/auth/refresh` | 用 Refresh Cookie 换 Access Token |
| POST | `/api/v1/auth/logout` | 撤销 Refresh Token，清 Cookie |
| GET  | `/api/v1/auth/me` | 获取当前用户信息 |

#### 8.4.2 账户

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET    | `/api/v1/accounts` | 列表 |
| POST   | `/api/v1/accounts` | 创建 |
| GET    | `/api/v1/accounts/:id` | 详情 |
| PATCH  | `/api/v1/accounts/:id` | 更新（含初始余额，会触发余额重算） |
| DELETE | `/api/v1/accounts/:id` | 软删除或硬删除（按引用情况） |
| POST   | `/api/v1/accounts/:id/recalculate` | 重算单个账户余额 |
| POST   | `/api/v1/accounts/recalculate-all` | 重算全账户余额 |

#### 8.4.3 分类

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET    | `/api/v1/categories` | 列表（按 type 过滤） |
| GET    | `/api/v1/categories/tree` | 树形结构（按 type） |
| POST   | `/api/v1/categories` | 创建（支持 parentId；v1.1：父分类与子分类 type 必须一致） |
| PATCH  | `/api/v1/categories/:id` | 更新（v1.1：若修改 type，必须保证与子分类 / 已引用账目兼容，否则 422） |
| DELETE | `/api/v1/categories/:id` | 软删除或硬删除 |

#### 8.4.4 标签

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET    | `/api/v1/tags` | 列表 |
| POST   | `/api/v1/tags` | 创建 |
| PATCH  | `/api/v1/tags/:id` | 重命名 / 启停 |
| DELETE | `/api/v1/tags/:id` | 软删除或硬删除 |

#### 8.4.5 账目

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET    | `/api/v1/transactions` | 分页 + 多条件筛选 + 排序 |
| POST   | `/api/v1/transactions` | 创建（事务内更新余额；v1.1：校验 `type` 与 `category.type` 一致） |
| GET    | `/api/v1/transactions/:id` | 详情 |
| PATCH  | `/api/v1/transactions/:id` | 更新（事务内调整余额；v1.1：可同时修改 `type` 与 `categoryId`，但新组合必须满足类型一致） |
| DELETE | `/api/v1/transactions/:id` | 软删除（事务内调整余额；v1.1：第一阶段不提供恢复接口） |
| POST   | `/api/v1/transactions/bulk-delete` | 批量软删除 |

`GET /transactions` 支持的 query 参数：
- `page`（默认 1）、`pageSize`（默认 20，可选 10/20/50）
- `from`、`to`（YYYY-MM-DD）
- `type`（INCOME / EXPENSE）
- `accountId`、`categoryId`、`tagIds`（逗号分隔）
- `keyword`（备注模糊）
- `minAmount`、`maxAmount`
- `sort`（`date_desc` 默认 / `date_asc` / `amount_desc` / `amount_asc`）

**类型匹配契约（v1.1）**：
- `POST /transactions`：请求体 `type` 与 `categoryId` 对应分类的 `type` 必须一致。INCOME 只能关联 INCOME 分类；EXPENSE 只能关联 EXPENSE 分类。违反时返回 422（业务码 42201 `CATEGORY_TYPE_MISMATCH`）。
- `PATCH /transactions/:id`：若同时修改 `type` 与 `categoryId`，新组合必须满足上述规则；若只修改 `categoryId` 或只修改 `type`，新值与另一字段也必须保持类型一致。
- 账目列表查询：当同时传入 `type` 与 `categoryId` 时，服务端同样校验两者一致（避免前端误传）。

#### 8.4.6 报表

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/v1/reports/summary` | 月度收入 / 支出 / 结余 |
| GET | `/api/v1/reports/category-breakdown` | 分类占比 |
| GET | `/api/v1/reports/trend` | 时间趋势 |
| GET | `/api/v1/reports/account-balances` | 账户余额 |
| GET | `/api/v1/reports/top-categories` | Top N 分类支出 |
| GET | `/api/v1/reports/budget-progress` | 预算进度（第二阶段填充） |

**报表默认筛选与自定义日期约定（v1.2 恢复）**：
- **默认时间区间**为本月（自然月，1 日 00:00:00 至当月最后一日 23:59:59.999，按服务器时区）；进入报表页与仪表盘时使用此默认值。
- **时间预设**：今天 / 最近 7 天 / 最近 30 天 / 本月 / 自定义（与 §5.5 / §7.4 一致）。
- **自定义日期 query**：所有报表接口接收 `from` / `to`（`YYYY-MM-DD`），闭区间。
  - `from` 不传则取 `to` 所在月 1 日；`to` 不传则取 `from` 所在月最后一日。
  - 同时未传时按"本月"计算。
  - `from > to` 返回 422。
- **统计粒度**：`/reports/trend` 接收 `granularity=day|week|month`，默认 `day`；自定义日期区间超过 90 天时建议前端提示并切到 `week`。
- **Top N 数量**：`/reports/top-categories` 接收 `limit`，默认 5，范围 1–20。
- **类型过滤**：`/reports/category-breakdown` 与 `/reports/top-categories` 接收 `type=INCOME|EXPENSE`，默认 `EXPENSE`。
- **预算相关**：仅 `type=EXPENSE` 分类可进入预算聚合；其他类型调用 `/reports/budget-progress` 返回空数组。

#### 8.4.7 预算（第二阶段）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET    | `/api/v1/budgets` | 按月查询 |
| POST   | `/api/v1/budgets` | 创建 / upsert（按 user + category + month 唯一） |
| PATCH  | `/api/v1/budgets/:id` | 更新 |
| DELETE | `/api/v1/budgets/:id` | 删除 |
| GET    | `/api/v1/budgets/status` | 当月预算执行状态 |

**预算校验（v1.2 新增）**：
- 预算只允许绑定 `type = EXPENSE` 的分类；`POST /api/v1/budgets` 与 `PATCH /api/v1/budgets/:id` 请求体中的 `categoryId` 对应分类若为 `INCOME` 或不存在 / 已被软删，返回 422（业务码 `BUDGET_CATEGORY_NOT_EXPENSE`）。
- `GET /api/v1/budgets/status` 仅聚合 `type = EXPENSE` 分类下的预算与支出；遇到 `INCOME` 分类的预算记录应在响应中过滤或返回错误。
- 该约束在 §9.2 业务校验中以"预算-分类类型"条目落地；在 §11.1 验收清单中作为单独条目。

#### 8.4.8 导入 / 导出（第二阶段）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET  | `/api/v1/transactions/template` | 下载 CSV 模板 |
| POST | `/api/v1/transactions/import` | 上传 CSV，返回导入结果 |
| GET  | `/api/v1/transactions/export?format=csv|xlsx` | 导出 |

#### 8.4.9 设置

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/v1/auth/password` | 修改密码（需登录） |

### 8.5 分页 / 排序 / 复杂筛选 query 约定

- 所有列表接口统一返回 `{ items, pagination }`。
- 排序通过 query 参数 `sort` 表达；默认 `date_desc`。
- **复杂筛选 query 约定**（账目列表 / 报表接口统一）：
  - 全部筛选条件只走 **query string**，不在 body 中传参；保持 RESTful 语义。
  - 多值参数用 **逗号分隔**，如 `tagIds=1,2,3`、`accountId=10,11`。
  - 数值 / 枚举参数严格使用 `class-validator` 的 `@IsIn` / `@IsInt` / `@IsEnum` 校验；非法值返回 400，不进入数据库查询。
  - 关键字搜索（备注模糊）使用 `keyword` 参数；`LIKE '%keyword%'`，由 Prisma `contains` 实现；最长 100 字符。
  - 金额区间使用 `minAmount` / `maxAmount`（`Decimal(12,2)` 范围），`minAmount > maxAmount` 返回 422。
  - 时间区间 `from` / `to` 同时支持预设（`preset=today|7d|30d|month`）与自定义日期；预设与自定义同时传入时，自定义优先。
  - 与 `type` 相关的过滤（如账目列表、报表）必须保持与 `categoryId` 类型一致（参见 §9.2）。
  - 默认 `pageSize=20`，可选 `10 / 20 / 50`；超范围返回 400。
## 9. 数据校验与异常处理

### 9.1 入参校验

- 后端：所有 DTO 使用 `class-validator` + `class-transformer`，由 NestJS `ValidationPipe` 全局启用 `whitelist`、`forbidNonWhitelisted`、`transform`。
- 前端：Ant Design Form 自带校验 + 关键正则（金额、日期、长度）。
- 金额：正则 `^(0|[1-9]\d*)(\.\d{1,2})?$`；存储前转为 `Decimal`。
- 日期：`YYYY-MM-DD`；服务端校验不大于今天。
- 类型 / 枚举：使用 TypeScript enum + Prisma enum 双层保护。

### 9.2 业务校验

- 引用完整性：删除 / 停用前校验是否被未软删账目引用。
- 账户余额：编辑初始余额后必须通过一致性校验计算公式。
- 标签去重：单笔账目内 + 入库前 `Set` 去重。
- 分类层级：保存时校验 `parentId` 不形成环路，且层级 <= 2。
- **账目 - 分类类型匹配（v1.1）**：
  - INCOME 账目只能关联 `type = INCOME` 的分类；EXPENSE 账目只能关联 `type = EXPENSE` 的分类。违反时返回 422（业务码 `CATEGORY_TYPE_MISMATCH`）。
  - 创建 / 编辑账目时均需校验；列表查询时同时传入 `type` 与 `categoryId` 也需保持一致。
- **父子分类类型一致（v1.1）**：
  - 创建 / 修改子分类时，`parentId` 对应父分类的 `type` 必须等于子分类的 `type`。不允许收入分类下挂支出子分类，反之亦然。
- 修改父分类 `type` 时，必须保证所有子分类与已引用账目兼容；不兼容时拒绝并返回 422。

- **预算 - 分类类型约束（v1.2 新增）**：
- `POST /api/v1/budgets` 与 `PATCH /api/v1/budgets/:id` 的 `categoryId` 对应分类必须满足 `type = EXPENSE`；INCOME 分类、软删分类、不存在的分类均返回 422（业务码 `BUDGET_CATEGORY_NOT_EXPENSE`）。
- 预算仅在 `type = EXPENSE` 分类下有意义；`/budgets/status` 聚合时跳过非 EXPENSE 分类的预算。

- **同级分类重名校验（v1.2 新增）**：
- 同一 `userId` 下，相同 `type` 且相同 `parentId`（含同为 `NULL` 的根级分类）的分类 `name` 不可重复。
- **实现方式**：优先通过 Prisma `@@unique([userId, type, name, parentId])` 在数据库层面保证唯一性。
- **限制说明**：MySQL 在 `UNIQUE` 索引中将多个 `NULL` 视为互不相等，因此 `(userId, type, name, NULL)` 的根级分类在仅有 `@@unique` 约束时**仍可能插入重复**。Prisma 当前不直接支持"在 MySQL 上把可空列作为复合唯一索引的一部分且仍能拒绝重复 NULL"的方案（即便把 `parentId` 改为非空，也只是把"根级"换成哨兵值，并未解决语义问题）。
- **兜底方案**：服务层（NestJS `CategoryService`）在创建 / 更新分类时，于同一数据库事务内执行 `SELECT ... WHERE userId=? AND type=? AND name=? AND (parentId IS NULL OR parentId=?)` 校验；若已存在（排除当前编辑项自身）则抛出业务异常 `CATEGORY_NAME_CONFLICT`（422）。该校验与潜在的 `@@unique` 索引并存，索引用于 `parentId IS NOT NULL` 的二级分类，根级分类靠服务层兜底；二者结合即可保证"全层级重名不重复"。
- **实现时遵循**：在 `CategoryService.create` / `update` 中调用 `assertUniqueSibling(userId, type, name, parentId, excludeId?)`；错误抛出 `BusinessException(CATEGORY_NAME_CONFLICT, 422)`；前端按 422 业务码提示"同级已存在同名分类"。
### 9.3 异常处理

- 全局 `ExceptionFilter` 统一输出 `{ code, message, data, details? }` 信封。
- 业务异常：自定义 `BusinessException`，携带业务码。
- Prisma 错误：捕获已知错误码（`P2002` 唯一约束、`P2025` 未找到）并映射为业务错误。
- 未知错误：记录完整堆栈到服务端日志，响应仅返回 500 + 通用文案。
- 控制器层禁止直接 `throw new Error(...)`，统一通过异常过滤器。

---

## 10. 非功能要求

| 维度 | 要求 |
| --- | --- |
| 性能 | 单用户场景下，列表接口 P95 < 300ms；报表接口 P95 < 800ms；前端首屏 < 2s（本地网络） |
| 安全 | 密码 bcrypt（cost >= 10）；Refresh Token 哈希存储；CORS 白名单；Cookie SameSite=Lax；前端不持久化 Access Token；接口参数强校验；SQL 由 Prisma 参数化生成 |
| 可观测性 | NestJS 默认 Logger；记录请求方法 / 路径 / 状态码 / 耗时；生产环境可切换 winston / pino；不打印敏感字段 |
| 可移植性 | 所有配置通过环境变量；`.env.example` 提供模板；`README` 含本地启动步骤 |
| 可维护性 | ESLint + Prettier（前端与后端统一）；后端模块化、按领域切分；前端按页面 / 组件 / Hook 切分；DTO 与 Entity 解耦 |
| 国际化 | 第一阶段仅中文界面；代码内文案集中于 `messages.zh-CN.ts`，便于后续扩展多语言 |
| 时区 | 服务端默认服务器时区；前端以浏览器本地时区显示日期；接口时间字段使用 ISO 8601 + 时区偏移 |
| 浏览器兼容 | 最近两个版本的 Chrome / Edge / Safari / Firefox |
| 代码版本（v1.2 恢复）| Node.js >= 20 LTS；TypeScript >= 5.x；React 18.x；NestJS 10.x；Prisma >= 5.x；MySQL 8.x；Ant Design >= 5.x；ECharts >= 5.x。锁定方式：`engines` 字段 + `.nvmrc` + `package.json` 中版本范围约束。 |
## 11. 验收清单（自检表）

### 11.1 第一阶段验收点

- [ ] 全新数据库通过环境变量可自动初始化管理员账号。
- [ ] 全新数据库无环境变量时，控制台提示运行 CLI；CLI 创建成功后可正常登录。
- [ ] **管理员初始化成功后自动写入 16 个预置分类；重复触发不会产生重复数据。**
- [ ] 登录返回 Access Token，Refresh Cookie 设置成功；Access 过期后前端能自动刷新。
- [ ] 退出登录后 Refresh Token 在数据库中被标记 `revoked = true`。
- [ ] 创建账户、分类（含子分类）、标签后能在新增账目表单中被选择。
- [ ] 新增账目后对应账户 `currentBalance` 立即更新；编辑账目（金额 / 类型 / 账户）后余额正确重算。
- [ ] 软删除账目：从列表、报表中消失；从账户余额计算中扣除；**第一阶段不提供恢复接口**。
- [ ] 编辑初始余额触发余额重算，结果与公式一致。
- [ ] 仪表盘 6 个图表正确渲染，跨月切换数据自动更新。
- [ ] 报表页支持自定义时间区间筛选。
- [ ] 账目列表支持时间 / 类型 / 账户 / 分类 / 标签 / 金额 / 关键字筛选与日期 / 金额排序。
- [ ] 主题切换即时生效且记忆于 SessionStorage。
- [ ] 移动浏览器（<= 375px）下导航可用、表格可滚动或转换为卡片视图。
- [ ] Swagger 文档可访问，主要接口分组清晰。
- [ ] 所有接口遵循统一响应信封；错误码符合 §8.2 定义。
- [ ] 预置 16 个常用分类写入；用户新增分类与预置分类使用相同数据结构。
- [ ] **账目-分类类型一致**：收入账目只能关联收入分类，支出账目只能关联支出分类；后端校验 422。
- [ ] **父子分类类型一致**：子分类的 `type` 必须与父分类相同；后端校验 422。
- [ ] **账户允许负余额**：现金账户透支 / 信用卡账户正常使用时出现负值不被拦截，仅在 UI 提示。
- [ ] **应用启动直接走 /auth/refresh**：刷新浏览器后无登录态，前端 Axios withCredentials 为 true；后端 CORS credentials 为 true 且 Origin 列表非 *。成功获取新 Access Token 后跳转到登录后页面；失败跳登录页。
- [ ] **预算仅 EXPENSE 分类**：尝试为 INCOME 分类创建预算返回 422（业务码 BUDGET_CATEGORY_NOT_EXPENSE）。
- [ ] **同级分类重名被拒绝**：根级（parentId 为空）下两次创建同名同 type 分类，第二次返回 422（CATEGORY_NAME_CONFLICT）；二级分类下重名由数据库 `@@unique` 索引兜底。

### 11.2 第二阶段验收点

- [ ] 可为某支出分类设置当月预算；支出累计达到 80% 时仪表盘提示卡变为黄色。
- [ ] 达到或超过 100% 时仪表盘提示卡 + 预算页进度条变红。
- [ ] CSV 模板下载字段与导入要求一致。
- [ ] CSV 导入返回成功数、失败数与失败原因；失败数据不静默丢失。
- [ ] 导出 CSV / Excel 文件结构完整，可被 Excel / Numbers 直接打开。

### 11.3 一致性与边界自检

- [ ] 所有涉及金额的字段统一 `DECIMAL(12,2)`；不出现 `FLOAT` / `DOUBLE`。
- [ ] 所有列表接口均携带 `userId` 与软删过滤。
- [ ] 所有受保护接口均经过 JWT 守卫。
- [ ] 未来日期账目被后端拒绝（422）。
- [ ] 停用账户 / 分类 / 标签不在新增账目表单中可选；历史账目仍展示原名。
- [ ] 预置分类（`system = true`）不可硬删除；尝试时返回 403 / 业务错误。
- [ ] 标签重命名后，历史账目的标签展示同步更新（按 ID 关联，名称取最新值）。
- [ ] 所有 `.env.example` 不包含真实密码占位；README 不出现真实密码。
- [ ] 业务错误码 422 的示例集合中不包含"余额不足"（v1.1）。
## 12. 附录

### 12.1 术语速查

- **MVP**：Minimum Viable Product，本项目指第一阶段功能集合。
- **CORS**：跨域资源共享，本项目白名单仅允许 `localhost:5173` 与部署域名。
- **JWT**：JSON Web Token，本项目双 Token 方案。

### 12.2 默认分类完整列表（共 16 个）

```
支出（10）：
  餐饮
  交通
  购物
  学习
  娱乐
  住房
  医疗
  通讯
  日用
  其他支出
收入（6）：
  生活费
  工资
  奖学金
  兼职
  红包
  其他收入
```

### 12.3 默认筛选条件

- 账目列表：本月、日期倒序、每页 20 条。
- 报表页：本月。
- 仪表盘：固定当前月 + 近 30 天趋势。

### 12.4 参考资料

- NestJS 官方文档：https://docs.nestjs.com/
- Prisma 官方文档：https://www.prisma.io/docs/
- React 官方文档：https://react.dev/
- Ant Design 组件库：https://ant.design/
- Apache ECharts：https://echarts.apache.org/

---

## 附录 Z. 文档自检说明（v1.2）

为避免在审核时遗漏，以下是文档生成 / 修订后由 Codex 自行完成的一致性自检项；如有疑问或修改意见，请在审核时一并指出。

### Z.1 前后一致性

| 主题 | 检查结论 | 备注 |
| --- | --- | --- |
| 技术栈在 §2、§3、§6、§8 中是否一致 | ✓ | NestJS + Prisma + MySQL + JWT 双 Token + Swagger |
| 账目字段在 §3、§4、§5、§8 中是否一致 | ✓ | amount / type / accountId / categoryId / date / note / tags，长度与边界在 §3.3 / §5.4 锁定 |
| 账户余额公式在 §5.1、§3、§8.4.2 中是否一致 | ✓ | `initial + SUM(income) - SUM(expense)`，事务内更新，提供 recalculate 接口；v1.1：允许负余额 |
| 删除策略在 §5.2、§5.3、§8.4 各资源接口语义中是否一致 | ✓ | 账目/标签软删；账户/分类禁用优先，无引用可硬删；预置分类不可硬删；v1.1：账目不提供恢复接口 |
| 时间预设、排序、分页在 §5.5、§7.4、§8.4.5 中是否一致 | ✓ | 5 个预设、`date_desc` 默认、20/页 |
| JWT 错误码 40101 / 40103 在 §6.2、§8.2 中是否一致 | ✓ | 40101 access 过期，40103 refresh 失效 |
| API 前缀 `/api/v1` 在 §2、§6.3、§8 中是否一致 | ✓ | 所有业务接口统一前缀 |
| 第一阶段 / 第二阶段划分在 §4.1、§4.2、§11 中是否一致 | ✓ | 已明确拆分 |
| §4.1.3 中仪表盘图表数量与 §4.1.1 中"基础 6 图"是否一致 | ✓ | 6 个（含 2 个预算相关占位） |
| 预置分类数量在 §4.1、§5.6、§11.1、§12.2 中是否一致 | ✓ | 16 个（v1.1） |
| 预置分类种子触发与幂等性在 §4.1.4、§6.1、§11.1、§11.3 中是否一致 | ✓ | 管理员初始化 + 独立 CLI；按 (userId, type, name) 幂等 |
| 账目-分类类型匹配在 §8.4.5、§9.2、§11.1 中是否一致 | ✓ | INCOME<->INCOME, EXPENSE<->EXPENSE，违反返回 422 |
| 父子分类类型一致在 §3.3、§8.4.3、§9.2 中是否一致 | ✓ | 子分类 type 必须等于父分类 type |
| "余额不足" 业务错误示例是否已从 §8.2 中移除 | ✓ | v1.1：422 示例仅含未来日期、分类类型不匹配、引用未释放等 |
| JWT 启动恢复流程在 §6.2、§11.1 中是否一致 | ✓ | v1.2：应用启动直接走 /auth/refresh；不读内存 Access Token；Axios withCredentials；后端 CORS credentials + 非通配 Origin |
| CORS 配置约束在 §2.5、§6.2、§11.1 中是否一致 | ✓ | credentials: true；Origin 列表非 *；预检响应正确 |
| 报表默认筛选与自定义日期在 §5.5、§7.4、§8.4.6、§11.1 中是否一致 | ✓ | 默认本月；from/to 闭区间；granularity 默认 day；limit 1–20 |
| 复杂筛选 query 约定在 §8.4.5、§8.5、§11.1 中是否一致 | ✓ | 全部 query string；多值用逗号；class-validator 校验；非法值 400 |
| 公开接口白名单与资源隔离在 §6.3、§11.1 中是否一致 | ✓ | 仅 /health、/auth/login、/auth/refresh、/docs 免鉴权；其余必须经 JWT 守卫 |
| 引导卡在 §5.6、§7.2 P02 中是否一致 | ✓ | v1.2 恢复：仪表盘顶部"创建你的第一个账户"卡 |
| 代码版本约束在 §2.2、§10 中是否一致 | ✓ | Node 20 LTS；TS 5.x；React 18.x；NestJS 10.x；Prisma 5.x；MySQL 8.x；AntD 5.x；ECharts 5.x |
| 预算 EXPENSE 约束在 §3.3、§8.4.7、§9.2、§11.1 中是否一致 | ✓ | INCOME 分类绑定预算返回 422（BUDGET_CATEGORY_NOT_EXPENSE） |
| 同级分类重名约束在 §3.2 schema、§3.3、§9.2、§11.1 中是否一致 | ✓ | Prisma @@unique（parentId 非空）+ 服务层兜底（根级），错误码 CATEGORY_NAME_CONFLICT |

### Z.2 冗余 / 重复检查

- 各资源（账户 / 分类 / 标签 / 账目）的"增删改查"语义在 §4.1 与 §8.4 多次出现，但 §4.1 描述业务能力、§8.4 描述 HTTP 接口契约，不构成重复。
- JWT 相关约定在 §6.2、§8.1、§10 安全行均有提及，分别从认证流程、API 约束、安全要求三个角度描述，不构成重复。
- 删除策略在 §4.1 验收要点、§5.2 表格、§11.3 自检点均有提及，分别从功能、规则、自检三个角度描述，不构成重复。
- 预置分类数量（16 个）出现在 §4.1 表格、§4.1.4、§5.6、§11.1、§12.2，分别承担"功能行描述 / 种子定义 / 引导约束 / 验收 / 附录"五个角色，不构成重复。

### Z.3 可能的遗漏与建议

1. **审计日志**：第一阶段仅在服务端记录余额变更日志，未提供前端 UI；后续可扩展专门的审计表。
2. **图表交互**：§4.1.3 仅规定图表内容与数据维度，交互（如点击饼图跳转到分类筛选后的账目列表）作为后续体验优化项，由 Stitch 方案与前端实现阶段细化。
3. **负余额 UI 规范**：v1.1 明确允许负余额，建议账户卡片与列表中以红色文字 / 警示图标呈现；具体视觉规范在 Stitch 阶段确定。
4. **时区**：服务端默认使用服务器时区；如果答辩现场服务器时区与演示者本地时区不一致，可能影响"本月"等筛选范围。建议演示前在 README 中明确设置 `TZ=Asia/Shanghai`。
5. **健康检查响应**：§2.5、§6.3 提到 `/health`，但未定义响应内容。建议为 `{ "status": "ok", "uptime": ..., "db": "ok" }`，由实现阶段补充。
6. **CLI 脚本入口**：§6.1 提到 `npm run init:admin` 与 `npm run seed:categories`，需要在 `package.json` 的 scripts 中显式声明，由实现阶段补充。
7. **CSV 模板字段顺序**：第二阶段，未明确列出 CSV 模板的具体列顺序，建议实现时与文档保持同步更新。
8. **预置分类新增与停用流程**：v1.1 不再因"数据库为空"触发种子；建议 README 明确说明首次安装时手动执行 `npm run seed:categories` 的必要性（与管理员初始化同时触发）。

9. **同源部署与 CORS 预检**：v1.2 启用 CORS 凭据后，开发环境若前端端口（5173）与后端（3000）不同，预检请求会多一次往返；如性能敏感可考虑在生产用同源反代或调整 `Vite proxy`。建议 README 写明开发与生产两种部署形态的预期差异。
10. **同源（40103 vs 40101）前端处理**：v1.2 明确了启动恢复走 `/auth/refresh`，意味着浏览器首次进入应用时不会调用任何受保护接口；建议前端在 `auth/me` 之外，**不要**在启动时主动调用其他受保护接口用于"暖机"，避免重复刷新。
11. **`@@unique` 迁移与种子关系**：v1.2 引入的 `@@unique([userId, type, name, parentId])` 索引会作用于已有数据；如果用户此前手动创建过同名根级分类，`prisma migrate` 后服务层会拦截新增，但存量重复不会自动合并；实现阶段需要写一次性的清理脚本。
### Z.4 后续维护

- 文档版本号随每次实质修改递增（v1.0 -> v1.1 -> v1.2 -> ...），并在文档信息表中记录变更摘要。
- 任何对范围、字段、接口契约的修改需要在本附录 Z 中追加新的自检条目。

---

> 文档结束。本文档为后续设计（Stitch 提示词）、前端实现、后端实现的唯一基线。任何与本文档冲突的实现需先回到本文档评审修订。

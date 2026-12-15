# LedgerFlow · 个人记账系统

一个清透、响应式的浏览器端个人记账本：**管账户、记流水、做预算、看报表**。桌面端侧边栏可收起，手机端使用底部导航；亮色 / 暗色主题与界面通透度也可以自己调节。

前后端分离、单仓库管理：后端 NestJS + Prisma + MySQL，前端 React + Vite + Ant Design + ECharts。

## 界面预览

> 以下截图由隔离的演示账本生成，金额、账户和备注都是虚构的演示数据，不包含真实账目。

### 首次使用

打开空账本时，会先请你设置自己的管理员账号和密码；创建成功后自动登录，并同时写入 16 个默认分类。

![LedgerFlow 首次设置管理员账号](docs/screenshots/setup.png)

### 登录

![LedgerFlow 登录页](docs/screenshots/login.png)

### 收支概览

本月结余 / 收入 / 支出一屏看清，下面接着是最近账目、当前账户余额、当月预算进度和近 30 天趋势。

![LedgerFlow 收支概览](docs/screenshots/dashboard.png)

### 账目明细

按日期、类型、分类、账户、标签筛选，支持备注搜索、排序、分页，行内直接编辑或删除。

![LedgerFlow 账目明细](docs/screenshots/transactions.png)

### 统计报表

今天 / 近 7 天 / 近 30 天 / 本月 / 自定义时间区间，查看收支趋势、分类占比、Top 分类、预算进度和账户余额。

![LedgerFlow 统计报表](docs/screenshots/reports.png)

### 预算管理

按月份和支出分类设置预算，实时显示已支出、使用率和「正常 / 接近上限 / 超支」状态。

![LedgerFlow 预算管理](docs/screenshots/budgets.png)

### 手机端

小屏下自动切换为手机布局：底部导航、紧凑的账目列表、竖排堆叠的概览卡片。

<img src="docs/screenshots/mobile-dashboard.png" width="320" alt="LedgerFlow 手机端收支概览" />

---

## 功能

- **认证与安全**：JWT 双 Token（Access 1h 放内存，Refresh 7d 走 httpOnly Cookie）、bcrypt 哈希；空账本首次打开自行设置管理员账号密码并自动登录，同时写入默认分类。后端启动不内置默认账号。
- **账户管理**：现金、银行卡、电子钱包、信用卡四类账户，支持新增、编辑、启停、删除，以及单个 / 全部余额重算。
- **收支分类**：最多两级分类树，预置 16 个常用收支分类，支持增删改、启停和排序。
- **标签**：自定义标签，一条账目可以选多个标签打标。
- **账目流水**：收入 / 支出两类账目的新增、编辑、删除（软删除）、多条件筛选、备注搜索、排序与分页；账户余额在事务内联动重算。
- **预算**：按月份 / 支出分类设置预算，查看已支出、使用率与超支提醒。
- **统计报表**：收支概览、收支趋势、账户余额分布、分类占比、Top 分类、预算进度。
- **导入导出**：账目 CSV 模板下载、批量导入与导出。
- **外观与移动端**：亮色 / 暗色主题、通透度滑杆、降低透明度开关（跟随系统无透明效果偏好）；桌面端可收起侧边栏，手机端使用底部导航、紧凑列表和自适应表单。
- **接口文档**：Swagger 交互式文档（`/api/v1/docs`）。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 前端 | React 18 · Vite 5 · TypeScript 5 · Ant Design 5 · ECharts 5 · TanStack Query · Zustand · Axios |
| 后端 | NestJS 10 · TypeScript 5 · Prisma 5 · class-validator · @nestjs/swagger · Passport JWT |
| 数据库 | MySQL 8.x（utf8mb4） |
| 认证 | JWT 双 Token + Refresh Cookie（httpOnly / SameSite=Lax）+ bcrypt |
| 运行时 | Node.js >= 20（见 `.nvmrc`） |

## 目录结构

```
.
├── backend/                    # NestJS API 服务
│   ├── prisma/
│   │   ├── schema.prisma       # 数据模型
│   │   └── migrations/         # 数据库迁移
│   ├── scripts/                # init:admin / seed:categories
│   ├── src/
│   │   ├── common/             # 守卫、拦截器、异常过滤器、装饰器
│   │   ├── health/             # 健康检查
│   │   └── modules/            # auth / accounts / categories / tags
│   │                           # transactions / reports / budgets / users / bootstrap
│   └── .env.example
├── frontend/                   # React + Vite 单页应用
│   ├── public/                 # 界面字体、应用图标、Web App Manifest 与素材许可
│   ├── src/
│   │   ├── api/                # 接口封装
│   │   ├── components/         # 通用组件、外观面板与报表卡片
│   │   ├── constants/          # 类型标签、排序与时间预设
│   │   ├── hooks/              # 响应式与透明度偏好
│   │   ├── layouts/            # 桌面侧栏 / 手机底部导航
│   │   ├── pages/              # Setup / Login / Dashboard / Transactions / Reports /
│   │   │                       # Accounts / Budgets / Categories / Tags / ImportExport / Settings
│   │   ├── stores/             # 状态管理
│   │   ├── styles/             # 全局样式与清透材质
│   │   └── utils/
│   └── .env.example
├── docs/screenshots/           # README 界面预览图（演示数据）
├── .env.example                # 后端环境变量模板（也可复制到 backend/.env）
├── REQUIREMENTS.md             # 需求基线文档
└── STITCH_PROMPT.md            # 界面设计方向说明
```

## 快速开始

### 0. 准备

- Node.js >= 20
- MySQL 8.x，先建一个空库（默认名 `jizhang`，字符集 `utf8mb4`）：

```sql
CREATE DATABASE jizhang CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

拉取仓库：

```bash
git clone https://github.com/1767586/ledgerflow.git
cd ledgerflow
```

### 1. 启动后端

```bash
cd backend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

编辑 `backend/.env`，至少把下面几项换成自己的值：

```dotenv
DATABASE_URL=mysql://root:<你的密码>@localhost:3306/jizhang
JWT_ACCESS_SECRET=<随机长字符串>
JWT_REFRESH_SECRET=<另一段随机长字符串>
CORS_ORIGIN=http://localhost:5173
```

```bash
npx prisma generate
npx prisma migrate deploy   # 建表
npm run start:dev           # 开发模式热重载，默认 http://localhost:3000
```

后端启动后不会自动创建管理员账号，也不需要配置 `ADMIN_USERNAME` / `ADMIN_PASSWORD`。首次打开前端会进入设置页，自己设置账号密码。

### 2. 启动前端

```bash
cd frontend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
npm run dev                 # http://localhost:5173
```

开发期前端把 `/api` 代理到 `VITE_API_PROXY_TARGET`（默认 `http://localhost:3000`），浏览器访问同源，Refresh Cookie 不受跨域影响。

打开 <http://localhost:5173>：

- 账本还没有管理员时，自动进入「设置你的账本账号」页面：填写用户名和密码（至少 8 位），点「创建并进入」后自动登录，同时生成 16 个默认分类。
- 已经有管理员时，直接显示登录页，用自己设置的账号登录。

### 访问地址

| 地址 | 说明 |
| --- | --- |
| <http://localhost:5173> | 前端页面 |
| <http://localhost:3000/api/v1> | 后端 API 前缀 |
| <http://localhost:3000/api/v1/docs> | Swagger 接口文档 |
| <http://localhost:3000/health> | 健康检查 |

## 首次使用与账号

- 管理员账号只在空账本首次设置时创建一次；创建后设置接口会拒绝重复创建，不同用户之间数据按 `userId` 隔离。
- 已有账号时，设置页不会再出现。忘记密码可以在 `backend/` 下执行 `npm run init:admin` 交互式重置管理员密码；也可以用 `npm run seed:categories` 重放默认分类（幂等）。
- 真实 `.env` 只留在本地，已被 `.gitignore` 忽略，不会被提交。仓库里只有占位符模板。

## 环境变量

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `NODE_ENV` | 运行环境 | `development` |
| `PORT` | 后端端口 | `3000` |
| `DATABASE_URL` | MySQL 连接串 | 必填 |
| `JWT_ACCESS_SECRET` | Access Token 签名密钥 | 必填 |
| `JWT_ACCESS_TTL` | Access Token 有效期 | `1h` |
| `JWT_REFRESH_SECRET` | Refresh Token 签名密钥 | 必填 |
| `JWT_REFRESH_TTL` | Refresh Token 有效期 | `7d` |
| `CORS_ORIGIN` | 允许的前端来源，逗号分隔，禁止 `*` | `http://localhost:5173` |
| `VITE_API_BASE_URL` | 前端请求基地址 | `/api/v1`（走 Vite 代理） |
| `VITE_API_PROXY_TARGET` | 开发期代理目标 | `http://localhost:3000` |

## 常用脚本

**后端**（`backend/`）

| 命令 | 作用 |
| --- | --- |
| `npm run start:dev` | 开发模式启动 |
| `npm run build` / `npm run start:prod` | 编译 / 运行生产构建 |
| `npm run typecheck` / `npm run lint` | 类型检查 / ESLint |
| `npm run prisma:migrate` | 开发环境迁移 |
| `npm run prisma:studio` | Prisma Studio 查看数据 |
| `npm run init:admin` | 交互式创建管理员或重置密码（忘记密码时使用） |
| `npm run seed:categories` | 写入默认分类（幂等） |

**前端**（`frontend/`）

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 开发服务器 |
| `npm run build` | 类型检查并构建到 `dist/` |
| `npm run preview` | 预览构建产物 |
| `npm run typecheck` / `npm run lint` | 类型检查 / ESLint |

## 接口约定

- 全局前缀 `/api/v1`（`/health` 除外），统一响应信封 `{ code, message, data }`。
- 认证接口：`GET /auth/setup-status`、`POST /auth/setup`、`POST /auth/login`、`POST /auth/refresh`、`POST /auth/logout`、`GET /auth/me`、`POST /auth/password`。
- 业务资源：`/accounts`、`/categories`、`/tags`、`/transactions`、`/budgets`、`/reports`。
- 账目导入导出：`GET /transactions/template`、`POST /transactions/import`、`GET /transactions/export`。

## 许可

课程作业项目，仅用于学习与演示。界面使用的开源字体与设计素材许可文本随仓库放在 `frontend/public/`。

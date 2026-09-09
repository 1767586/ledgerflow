# LedgerFlow · 个人记账系统

> 大学生课程作业 · 浏览器端单用户个人记账系统
> 当前阶段：**基线初始化** —— 仅完成需求文档与设计稿入库，尚未编写任何业务代码。

---

## 一、项目状态

| 阶段 | 状态 |
| --- | --- |
| 需求分析（REQUIREMENTS v1.2） | ✅ 已冻结 |
| Stitch 设计稿导入 | ✅ 已入库（11 张页面 + 设计令牌） |
| 仓库 / 提交基线 | ✅ 已初始化（当前提交：`chore: initialize project baseline`） |
| 阶段 1 基础架构（前后端骨架 + Prisma + Swagger + /health） | ⏳ 未开始 |
| 阶段 2 认证（管理员初始化 + JWT 双 Token） | ⏳ 未开始 |
| 阶段 3 基础业务（账户/分类/标签/账目 CRUD） | ⏳ 未开始 |
| 阶段 4 报表 + 前端联调（仪表盘 6 图 + 报表 + 列表 + 表单 + 主题 + 响应式） | ⏳ 未开始 |
| 阶段 5 第二阶段占位（预算 / 导入导出） | ⏳ 未开始 |

> 任何"已完成"的功能均不在当前阶段宣称；后续开发以此 README 状态为准。

## 二、需求与设计基线

- **需求文档**：[`REQUIREMENTS.md`](./REQUIREMENTS.md) —— v1.2 冻结基线，是后续设计与编码的唯一权威。任何与本文档冲突的实现需先回到该文档评审修订。
- **设计提示词**：[`STITCH_PROMPT.md`](./STITCH_PROMPT.md) —— Stitch 阶段使用的页面功能与视觉方向描述。
- **Stitch 设计稿**：[`stitch_/`](./stitch_) —— 11 张页面 HTML 与对应截图（`_1` ~ `_11`），以及统一的设计令牌 [`stitch_/sovereign_ledger/DESIGN.md`](./stitch_/sovereign_ledger/DESIGN.md)（颜色、字体、圆角、阴影、组件样式）。

> **重要**：在动手写前端之前，请先阅读 `stitch_/sovereign_ledger/DESIGN.md`，了解配色、字体与组件约束；不要自行替换视觉风格。

## 三、技术栈（按 REQUIREMENTS §2.2，阶段 1 起严格遵循）

| 层 | 选型 |
| --- | --- |
| 前端 | React 18 + Vite + TypeScript + Ant Design 5 + ECharts 5 + Axios + TanStack Query + Zustand |
| 后端 | NestJS 10 + TypeScript 5 + Prisma 5 + class-validator + @nestjs/swagger |
| 数据库 | MySQL 8.x（`utf8mb4` / `utf8mb4_unicode_ci`） |
| 认证 | JWT 双 Token（Access 1h 内存 / Refresh 7d httpOnly Cookie），bcrypt 哈希 |
| Node | >= 20 LTS（见 `.nvmrc`） |

## 四、本地环境变量

1. 复制模板： `cp .env.example .env` （Windows PowerShell：`Copy-Item .env.example .env`）。
2. 将其中 `<SET_ME>` 占位符替换为本地真实值。**任何真实 `.env`、真实密码、真实 Token 不得提交到仓库。**
3. 关键变量：
   - `DATABASE_URL`：MySQL 连接串
   - `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`：双 Token 签名密钥
   - `ADMIN_USERNAME` / `ADMIN_PASSWORD`：管理员初始化（可后续通过 `npm run init:admin` 覆盖）
   - `CORS_ORIGIN`：逗号分隔的具体来源列表；启用 `credentials: true` 后**不得使用 `*`**
   - `VITE_API_BASE_URL`：前端访问后端的基地址

## 五、当前仓库结构

```
D:\jizhang
├── .gitignore              # 已配置
├── .nvmrc                  # Node 20
├── .env.example            # 环境变量模板（占位符）
├── README.md               # 当前文件
├── REQUIREMENTS.md         # v1.2 冻结需求
├── STITCH_PROMPT.md        # Stitch 设计提示词
└── stitch_/                # Stitch 设计稿（原始资料，不动）
    ├── sovereign_ledger/DESIGN.md
    └── _1 ~ _11/{code.html, screen.png}
```

> 前端 / 后端工程目录（`frontend/`、`backend/`）将在阶段 1 创建。

## 六、贡献与开发约定

- **需求基线不可改**：`REQUIREMENTS.md` 由需求分析阶段产出且已冻结 v1.2。任何范围、字段、接口契约的修改需先回到需求文档评审。
- **小步、可回滚**：每完成一个子任务做一次提交，方便回退；禁止单次重写整个项目。
- **不写假数据**：所有业务数据必须来自 REST 接口，不在前端硬编码。
- **敏感信息**：真实密码、Token、数据库密码、密钥一律不进代码、日志、README 或提交。
- **数据库操作**：禁止执行 `DROP` / `TRUNCATE` / 删除项目文件等破坏性操作。

## 七、许可

课程作业项目，仅用于学习与答辩演示。
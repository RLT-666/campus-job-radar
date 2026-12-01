# 注册功能与用户资料持久化 · 团队反馈落实文档

> 版本：v1.0 ｜ 日期：2026-12-01 ｜ 状态：代码已落地，待推送与数据库侧确认
> 适用仓库：campus-job-radar（Next.js 16 + Supabase Auth/Postgres，包管理 pnpm）

---

## 一、反馈要点梳理（原话 → 定性 → 状态）

| # | 反馈摘要 | 问题定性 | 当前状态 |
|---|---|---|---|
| F1 | 注册须在 `signUp` 的 `options.data` 中传入 `username`、`phone`，供数据库触发器自动写 `profiles` 表 | 契约对齐（键名不一致：前端原用 `nickname`） | ✅ 已落地（键名统一为 `username`/`phone`） |
| F2 | 「创建账号页面在哪？代码里没看到调用 `supabase.auth.signUp` 的地方」，要求推送注册功能代码 | 信息补全 + 仓库管理（代码未推送） | ✅ 路径已明确（见第二节）；⏳ 待 git 推送 |
| F3 | 触发器从 `raw_user_meta_data` 抽取 `username`/`phone` 写入新建的 `profiles` 表 | 双写机制协调（触发器 vs 前端同步接口） | ✅ 已协调（触发器为主、API 兜底，幂等不冲突，见第四节） |
| F4 | Supabase `signUp` 的 metadata 存于 `auth.users.raw_user_meta_data`（JSONB） | 认知对齐 | ✅ 已文档化（见第三节），并据此修正了此前「写 `auth.users.phone` 列」的错误预期 |

---

## 二、F2 答复：注册功能代码位置（精确到文件与函数）

| 环节 | 位置 | 说明 |
|---|---|---|
| 创建账号页面 | [src/app/login/page.tsx](file:///d:/campus-job-radar/campus-job-radar/src/app/login/page.tsx) | 登录页三态 Tab 中的「注册账号」表单（用户名/手机号/邮箱/密码/确认密码），提交入口 `handleRegisterSubmit` |
| `supabase.auth.signUp` 调用点 | [src/lib/auth/client.ts](file:///d:/campus-job-radar/campus-job-radar/src/lib/auth/client.ts) → `signUpWithPassword()` | 封装 `auth.signUp({ email, password, options: { data: metadata } })`，metadata 即 `{ username, phone }` |
| 表单校验 | [src/lib/auth/validation.ts](file:///d:/campus-job-radar/campus-job-radar/src/lib/auth/validation.ts) | 手机号格式 / 密码强度 / 确认密码等，20 个单测覆盖 |
| 资料兜底同步 | [src/app/api/auth/profile/route.ts](file:///d:/campus-job-radar/campus-job-radar/src/app/api/auth/profile/route.ts) | `POST /api/auth/profile`，服务端 upsert `profiles` |

**行动项（负责人：前端）**：当前改动在本地分支，需执行 `git add -A && git commit && git push` 推送至远端，队友拉取后即可在上述路径看到完整注册链路。验收：远端仓库可见上述四个文件。

---

## 三、数据契约（与触发器对齐后的最终口径）

### 3.1 注册 metadata（写入 `auth.users.raw_user_meta_data`）

```json
{
  "username": "张同学",
  "phone": "13800138000"
}
```

- 键名固定为 **`username`**、**`phone`**（与触发器抽取逻辑一致；此前的 `nickname` 已全链路更名）。
- 写入方式：`signUp` 的 `options.data`，无需额外接口。

### 3.2 `profiles` 表结构（[supabase/migrations/20261130000000_profiles.sql](file:///d:/campus-job-radar/campus-job-radar/supabase/migrations/20261130000000_profiles.sql)）

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | uuid PK | 关联 `auth.users(id) on delete cascade` |
| `username` | text | 用户名（原 `nickname` 列已更名，见 4.3 兼容处理） |
| `phone` | text | 手机号 |
| `created_at` / `updated_at` | timestamptz | 自动维护 |

RLS：启用；仅允许用户 select/insert/update **自己的行**（`auth.uid() = id`）。

### 3.3 `profiles` 的双通道写入（互不冲突）

| 通道 | 触发时机 | 实现方 | 特性 |
|---|---|---|---|
| **数据库触发器（主）** | `auth.users` 插入（注册）瞬间 | 队友（后端/DB） | 从 `raw_user_meta_data` 抽取 `username`/`phone` 插入 |
| **API 兜底（辅）** | 密码登录成功 / 注册成功 | 前端（`POST /api/auth/profile`） | `upsert ... on conflict (id)`，幂等；补写邮箱确认开启场景下注册时未同步的数据 |

幂等性说明：两通道对同一 `id` 写入一致内容，upsert 保证不产生重复行；API 通道 fail-soft（表未建/触发器异常仅告警，不阻断登录）。

---

## 四、可落地优化方案（逐项：方案 / 实施路径 / 验收标准）

### 4.1 metadata 键名统一 `nickname → username`（对应 F1）✅ 已完成

- **改动清单**：
  - [login/page.tsx](file:///d:/campus-job-radar/campus-job-radar/src/app/login/page.tsx)：`signUpWithPassword(..., { username: name, phone: phoneValue })`
  - [client.ts](file:///d:/campus-job-radar/campus-job-radar/src/lib/auth/client.ts)：`metadata?: { username?: string; phone?: string }`
  - [api/auth/profile/route.ts](file:///d:/campus-job-radar/campus-job-radar/src/app/api/auth/profile/route.ts)：白名单字段与 upsert 列同步改为 `username`
  - [use-auth-user.ts](file:///d:/campus-job-radar/campus-job-radar/src/lib/auth/use-auth-user.ts)：展示名优先级首位追加 `username`（保留 `nickname` 等作为历史账号兼容回退）
- **验收标准**：注册新账号后，Dashboard → Auth → 该用户 → Raw JSON 中可见 `"username"` 与 `"phone"`；`profiles` 表对应行 `username` 列有值；仪表盘问候语显示注册的用户名。

### 4.2 注册代码推送（对应 F2）⏳ 待执行

- **实施路径**：`git add -A` → `git commit`（遵循 git-commit-message 规范）→ `git push`。
- **验收标准**：队友拉取后能在 2.1 表格所列路径看到注册页面与 `signUp` 调用。

### 4.3 数据库迁移执行与列名兼容（对应 F3）⏳ 待 DB 侧确认

- **实施路径**：在 Supabase SQL Editor 执行 [20261130000000_profiles.sql](file:///d:/campus-job-radar/campus-job-radar/supabase/migrations/20261130000000_profiles.sql)。
  - 若队友已自建 `profiles` 表且列名为 `nickname`，追加执行迁移文件内的兼容语句：`alter table public.profiles rename column nickname to username;`
  - 若队友表结构与本迁移冲突（列名/类型不同），以**触发器实际写入的列名为准**回传截图或 SQL 原文，前端同步修正 API upsert 字段。
- **验收标准**：`profiles` 表存在、RLS 启用、列名与触发器写入列完全一致；注册 → 表中新增一行且无报错。

### 4.4 双写不冲突验证（对应 F3）✅ 机制已就绪

- **验收标准**：同一账号连续注册后登录 3 次，`profiles` 中始终只有 1 行且内容正确；`POST /api/auth/profile` 在未登录时返回 401（已实测）。

---

## 五、遗留确认项（需队友答复）

1. **触发器 SQL 原文**：确认目标列名为 `username`/`phone`（若不同，前端 API 兜底字段需同步修改）。
2. **邮箱确认（Confirm email）开关状态**：开启 → 注册后无会话，走「确认邮件已发送」页，激活后密码登录补写 `profiles`；关闭 → 注册即登录并即时跳转看板。

---

## 六、回归测试记录（2026-12-01 实测）

| 验证项 | 结果 |
|---|---|
| `pnpm test`（vitest：看板 reducer 13 + 表单校验 20 + 埋点 2） | ✅ 35/35 |
| `pnpm lint` | ✅ 0 error / 0 warning |
| `pnpm build`（Turbopack + TypeScript 全量检查） | ✅ 16 条路由生成成功 |
| 路由探活（13 条：页面 200/307、API 200/401、旧路径 308 重定向） | ✅ 全部符合预期 |
| `POST /api/auth/profile` 未登录 | ✅ 401 |

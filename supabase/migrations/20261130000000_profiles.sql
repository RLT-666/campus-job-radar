-- ============================================================
-- profiles 表：注册用户的业务资料（用户名 / 手机号）持久化
-- ============================================================
-- 背景：Supabase 邮箱注册时，auth.users.phone 列（供短信登录身份使用）
-- 永远为 NULL，注册表单的手机号只能进 raw_user_meta_data（JSONB），
-- Dashboard Overview 的 Phone 字段读不到，业务查询也不方便。
-- 本表提供可查询的列式存储：id 关联 auth.users，RLS 限定只写/读自己的行。
-- 执行方式：Supabase Dashboard → SQL Editor 粘贴执行（项目为 Dashboard 托管库）。
-- ============================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- username/phone 键名与注册 metadata 及队友的触发器契约对齐
  username text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 兼容说明：若旧版本迁移（列名为 nickname）已在本库执行过，
-- 请追加执行以下语句完成列名对齐；未执行过则忽略：
--   alter table public.profiles rename column nickname to username;

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

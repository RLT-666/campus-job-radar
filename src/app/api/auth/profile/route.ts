// ============================================================
// 用户资料同步接口：POST /api/auth/profile
// ============================================================
// 注册 / 登录成功后由前端调用，把用户名与手机号写入业务表 profiles
//（表结构见 supabase/migrations/20261130000000_profiles.sql）。
// 说明：Supabase 邮箱注册只写 raw_user_meta_data（JSONB），auth.users.phone
// 列专为短信登录身份保留、无法经 API 写入 —— 业务资料必须落自己的表。
// 服务端以当前会话用户身份 upsert，RLS 限定只能写自己的行。
// fail-soft：profiles 表尚未创建时同步失败不影响登录态，仅返回 503 由前端告警。
// ============================================================
import { NextResponse } from 'next/server'

import { createClient } from '@/lib/supabase/server'

interface ProfilePayload {
  username?: unknown
  phone?: unknown
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }

  const body = (await request.json().catch(() => null)) as ProfilePayload | null

  // 字段白名单：请求体缺失时回退注册时写入的 user_metadata（键 username/phone）
  const meta = (user.user_metadata ?? {}) as { username?: string; phone?: string }
  const username =
    typeof body?.username === 'string' && body.username.trim()
      ? body.username.trim()
      : (meta.username ?? null)
  const phone =
    typeof body?.phone === 'string' && body.phone.trim()
      ? body.phone.trim()
      : (meta.phone ?? null)

  const { error } = await supabase
    .from('profiles')
    .upsert(
      { id: user.id, username, phone, updated_at: new Date().toISOString() },
      { onConflict: 'id' },
    )

  if (error) {
    console.warn('[profile] profiles 同步失败（表可能尚未创建）:', error.message)
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 503 },
    )
  }

  return NextResponse.json({ success: true })
}

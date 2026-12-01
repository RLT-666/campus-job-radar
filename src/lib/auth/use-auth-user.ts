// ============================================================
// 当前登录用户信息 Hook（用户名展示的标准接口）
// ============================================================
// 用途：顶栏/问候语等区域展示当前登录用户。
// 行为：
//   - 挂载时通过 supabase.auth.getUser() 拉取当前会话用户；
//   - 订阅 onAuthStateChange：登录（SIGNED_IN）、登出（SIGNED_OUT）、
//     用户资料更新（USER_UPDATED）时自动同步，天然兼容登录状态切换；
//   - 展示名优先级：user_metadata.username / nickname / name / full_name /
//     user_name → 邮箱前缀 → 兜底「同学」（注册/登录流程完成后自动
//     渲染真实用户名，无需页面关心细节）。
// 页面只依赖本 Hook，不直接触碰 Supabase（与 lib/auth/client.ts 同一口径）。
// ============================================================
'use client'

import { useEffect, useState } from 'react'

import { createClient } from '@/lib/supabase/client'

/** 兜底展示名：未登录或拿不到用户名时显示 */
const FALLBACK_NAME = '同学'

export interface AuthUserDisplay {
  /** 用户 id（未登录为 null） */
  userId: string | null
  /** 邮箱（未登录为 null） */
  email: string | null
  /** 展示名：用户名优先，邮箱前缀次之，兜底「同学」 */
  displayName: string
}

const NOT_LOGGED_IN: AuthUserDisplay = {
  userId: null,
  email: null,
  displayName: FALLBACK_NAME,
}

/** 从 user_metadata 与邮箱推导展示名 */
function resolveDisplayName(
  email: string | null | undefined,
  metadata: Record<string, unknown> | null | undefined,
): string {
  const candidates = [
    metadata?.username,
    metadata?.nickname,
    metadata?.name,
    metadata?.full_name,
    metadata?.user_name,
  ]
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim()
    }
  }
  if (email) {
    const prefix = email.split('@')[0]
    if (prefix) return prefix
  }
  return FALLBACK_NAME
}

function toDisplay(user: {
  id: string
  email?: string | null
  user_metadata?: Record<string, unknown> | null
}): AuthUserDisplay {
  return {
    userId: user.id,
    email: user.email ?? null,
    displayName: resolveDisplayName(user.email, user.user_metadata),
  }
}

/** 当前登录用户展示信息（登录状态切换时自动更新） */
export function useAuthUser(): AuthUserDisplay {
  const [user, setUser] = useState<AuthUserDisplay>(NOT_LOGGED_IN)

  useEffect(() => {
    const supabase = createClient()
    let mounted = true

    // 初次同步：拉取当前会话用户（注册/登录完成后再进入页面即生效）
    void supabase.auth.getUser().then(({ data: { user: current } }) => {
      if (mounted) setUser(current ? toDisplay(current) : NOT_LOGGED_IN)
    })

    // 订阅登录态变化：登录 / 登出 / 资料更新均动态刷新
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return
      setUser(session?.user ? toDisplay(session.user) : NOT_LOGGED_IN)
    })

    return () => {
      mounted = false
      data.subscription.unsubscribe()
    }
  }, [])

  return user
}

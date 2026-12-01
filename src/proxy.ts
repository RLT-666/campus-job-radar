import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// 受保护路径：只有这些路径（以及 /login 的已登录重定向）才需要鉴权判定
const PROTECTED_PREFIXES = ['/board', '/timeline', '/me', '/match']

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isProtectedPath = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))

  // 公开页面与 /api/*：直接放行，不做 getUser 网络调用。
  // 修复注册后跳转卡顿：此前每个请求（含公开页与 API）都先往返一次
  // Supabase Auth 验证用户，叠加跳转后的双重导航造成长时间无响应。
  // /api/* 路由内部自行用服务端 client getUser 校验，不依赖 proxy。
  if (!isProtectedPath && pathname !== '/login') {
    return NextResponse.next()
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // 1. 获取当前用户（仅保护页与登录页会走到这里）
  const { data: { user } } = await supabase.auth.getUser()

  // 2. 未登录访问受保护页面 -> 去登录
  if (!user && isProtectedPath) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.searchParams.set('next', pathname)
    return NextResponse.redirect(url)
  }

  // 3. 已登录访问登录页 -> 去投递看板
  if (user && pathname === '/login') {
    const url = request.nextUrl.clone()
    url.pathname = '/board'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4)$).*)',
  ],
}

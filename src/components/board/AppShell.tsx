// 应用外壳：左侧导航栏 + 顶部搜索栏（按 UI 设计图实现，浅色主题）。
// 说明：
//   - 当前仅 /board 有真实页面，其余菜单项为占位（不导航），
//     后续页面落地后在 NAV_ITEMS 补 href 即可；
//   - 搜索框 / 主题切换 / 消息通知为设计图视觉位，交互后续迭代接入；
//   - 侧边栏在 < lg 视口隐藏，顶部栏左侧补品牌 logo 保证移动端可用。
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BellRing,
  Building,
  CalendarClock,
  CalendarDays,
  ChartColumn,
  LayoutDashboard,
  NotebookPen,
  Radar,
  Search,
  Settings,
  Sparkles,
  SquareKanban,
  Sun,
  UserRound,
  type LucideIcon,
} from 'lucide-react'

import { cn } from '@/lib/utils'

interface NavItem {
  label: string
  icon: LucideIcon
  /** 有真实页面的菜单项提供路由，占位项为 undefined */
  href?: string
}

const NAV_ITEMS: NavItem[] = [
  { label: '仪表盘概览', icon: LayoutDashboard, href: '/dashboard' },
  { label: '校招时间线', icon: CalendarClock, href: '/timeline' },
  { label: '投递看板', icon: SquareKanban, href: '/board' },
  { label: '公司跟踪', icon: Building },
  { label: '面试日程', icon: CalendarDays },
  { label: 'AI 简历匹配', icon: Sparkles },
  { label: '面经笔记', icon: NotebookPen },
  { label: '数据统计', icon: ChartColumn },
  { label: '提醒中心', icon: BellRing },
  { label: '我的设置', icon: Settings },
]

function NavList() {
  const pathname = usePathname()

  return (
    <nav className="flex flex-1 flex-col gap-0.5 px-3 py-3">
      {NAV_ITEMS.map((item) => {
        const active = item.href !== undefined && pathname === item.href
        const content = (
          <>
            <item.icon size={16} aria-hidden="true" />
            <span>{item.label}</span>
          </>
        )
        return item.href ? (
          <Link
            key={item.label}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-9 items-center gap-2.5 rounded-lg px-3 text-[13.5px] transition-colors duration-150',
              active
                ? 'bg-[#eef3fe] font-semibold text-[#2b5cff]'
                : 'text-[#5b6472] hover:bg-[#f5f6fa] hover:text-[#1f2533]',
            )}
          >
            {content}
          </Link>
        ) : (
          <span
            key={item.label}
            className="flex h-9 cursor-default items-center gap-2.5 rounded-lg px-3 text-[13.5px] text-[#5b6472] transition-colors duration-150 hover:bg-[#f5f6fa] hover:text-[#1f2533]"
          >
            {content}
          </span>
        )
      })}
    </nav>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh bg-[#f5f6fa]">
      {/* 侧边栏：桌面端固定左侧 */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[230px] flex-col border-r border-[#eef0f4] bg-white lg:flex">
        {/* 品牌 */}
        <div className="flex h-16 shrink-0 items-center gap-2 px-5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-[#2b5cff] text-white">
            <Radar size={18} aria-hidden="true" />
          </span>
          <span className="text-[17px] font-bold text-[#1a2030]">校招雷达</span>
        </div>
        <NavList />
      </aside>

      {/* 主区域：顶部栏 + 内容 */}
      <div className="flex min-h-svh flex-1 flex-col lg:pl-[230px]">
        {/* 顶部搜索栏 */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-[#eef0f4] bg-white px-4 sm:px-6">
          {/* 移动端品牌：桌面端由侧边栏展示 */}
          <div className="flex items-center gap-2 lg:hidden">
            <span className="flex size-7 items-center justify-center rounded-lg bg-[#2b5cff] text-white">
              <Radar size={16} aria-hidden="true" />
            </span>
            <span className="text-[15px] font-bold text-[#1a2030]">校招雷达</span>
          </div>

          {/* 搜索框：居中，窄屏折行占剩余空间 */}
          <div className="mx-auto hidden w-full max-w-md sm:block">
            <div className="flex h-9 items-center gap-2 rounded-lg bg-[#f5f6fa] px-3 text-[#a5adbd]">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                placeholder="搜索公司、岗位、行业"
                aria-label="搜索公司、岗位、行业"
                className="w-full bg-transparent text-[13px] text-[#1f2533] outline-none placeholder:text-[#a5adbd]"
              />
            </div>
          </div>

          {/* 右侧操作区 */}
          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              aria-label="切换主题"
              className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-[#5b6472] transition-colors duration-150 hover:bg-[#f5f6fa] hover:text-[#1f2533] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b5cff]/40"
            >
              <Sun size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="查看通知（有未读）"
              className="relative flex size-9 cursor-pointer items-center justify-center rounded-lg text-[#5b6472] transition-colors duration-150 hover:bg-[#f5f6fa] hover:text-[#1f2533] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b5cff]/40"
            >
              <BellRing size={17} aria-hidden="true" />
              {/* 未读红点 */}
              <span
                aria-hidden="true"
                className="absolute right-2 top-2 size-1.5 rounded-full bg-[#f43f5e]"
              />
            </button>
            {/* 头像 */}
            <button
              type="button"
              aria-label="个人中心"
              className="ml-1 flex size-9 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#3b6cff] to-[#7c5cd6] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b5cff]/40"
            >
              <UserRound size={17} aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  )
}

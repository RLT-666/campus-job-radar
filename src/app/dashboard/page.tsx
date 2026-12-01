// ============================================================
// 仪表盘页（/dashboard）：全站枢纽 · 仪表盘概览
// ============================================================
// 定位：四张统计卡（在投 / 面试中 / 已 Offer / 本月提醒）承担状态速览；
// 漏斗与趋势图承担自我评估；右侧「即将截止」是最高频点击入口，
// 每条可跳转对应岗位（sourceUrl）或投递看板详情。
//
// 数据流：
//   - 统计卡 / 即将截止：由投递看板数据（board-api，按登录用户个性化）实时派生；
//   - 漏斗 / 趋势：优先走真实统计接口 GET /api/dashboard/stats（服务端按
//     user_id 聚合，dashboard-api 适配层），接口失败回退本地派生 / 演示数据。
// 图表零依赖：漏斗纯 CSS，趋势手写 SVG（components/dashboard/*）。
// 路由命名依据官方开发文档：仪表盘概览 → /dashboard（原 /overview 已重定向）。
// ============================================================
'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  ArrowRight,
  CalendarDays,
  ChartColumn,
  Lightbulb,
  NotebookPen,
  Plus,
  RefreshCw,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'

import { AppShell } from '@/components/board/AppShell'
import { fetchBoardApplications } from '@/components/board/board-api'
import { daysUntilDeadline } from '@/components/board/status'
import { useAuthUser } from '@/lib/auth/use-auth-user'
import {
  deriveApplicationStats,
  StatCardsRow,
} from '@/components/stats/stat-cards'
import {
  ConversionFunnel,
  type FunnelStage,
} from '@/components/dashboard/conversion-funnel'
import { TrendChart, type TrendSeries } from '@/components/dashboard/trend-chart'
import { DeadlineList, type DeadlineItem } from '@/components/dashboard/deadline-list'
import {
  fetchDashboardStats,
  type DashboardStats,
} from '@/components/dashboard/dashboard-api'
import type { Application } from '@/mocks/applications'

/** 近十二周趋势（双周粒度，统计接口失败时的降级演示数据） */
const TREND_FALLBACK: TrendSeries = {
  weeks: ['9/14-9/27', '9/28-10/11', '10/12-10/25', '10/26-11/08', '11/09-11/22', '11/23-12/06'],
  applied: [8, 12, 9, 14, 17, 21],
  interviews: [2, 3, 4, 5, 7, 9],
}

/** 近期动态（静态演示，动态流契约就绪后替换） */
const RECENT_ACTIVITIES = [
  { dot: 'bg-[#2b5cff]', text: '投递流转：字节跳动 · 后端开发实习生 已通过初筛', time: '2 小时前' },
  { dot: 'bg-[#1ea35c]', text: '有个新的面试安排：腾讯 · 产品经理实习生', time: '5 小时前' },
  { dot: 'bg-[#e5484d]', text: '提醒：华为 · 算法工程师投递即将截止', time: '1 天前' },
] as const

/** 快速操作入口（模块未上线的置为不可点，标注「建设中」） */
const QUICK_ACTIONS: {
  label: string
  sub: string
  icon: LucideIcon
  iconClassName: string
  href?: string
}[] = [
  { label: '新建投递', sub: '记录新的投递', icon: Plus, iconClassName: 'bg-[#eef3fe] text-[#2b5cff]', href: '/board' },
  { label: '添加面试', sub: '安排面试日程', icon: CalendarDays, iconClassName: 'bg-[#e6f6ee] text-[#1ea35c]', href: '/board' },
  { label: 'AI 简历匹配', sub: '智能匹配岗位', icon: Sparkles, iconClassName: 'bg-[#f1edfd] text-[#7c5cd6]' },
  { label: '写面经笔记', sub: '记录面试经验', icon: NotebookPen, iconClassName: 'bg-[#fff3e6] text-[#ef8f1f]', href: '/board' },
  { label: '数据统计', sub: '查看投递分析', icon: ChartColumn, iconClassName: 'bg-[#eef3fe] text-[#0ea5e9]' },
]

const INTERVIEW_STATUSES = ['interview_1', 'interview_2', 'interview_3', 'hr'] as const

/** 派生漏斗与即将截止（统计卡统一走 deriveApplicationStats 共用口径） */
function deriveOverview(apps: Application[]) {
  const count = (statuses: string[]) =>
    apps.filter((app) => statuses.includes(app.status)).length

  const offers = count(['offer'])

  // 漏斗（cumulative 口径）：后一环节累计包含前一环节已到达者
  const funnelTotal = apps.length
  const funnelCounts = [
    count(['wishlist']),
    funnelTotal - count(['wishlist']),
    count(['written', ...INTERVIEW_STATUSES, 'offer']),
    count(['interview_1', ...INTERVIEW_STATUSES.slice(1), 'offer']),
    count(['interview_2', 'interview_3', 'hr', 'offer']),
    count(['hr', 'offer']),
    offers,
  ]
  const funnelLabels = ['想投', '已投', '笔试', '一面', '二面', 'HR面', 'Offer']
  const funnel: FunnelStage[] = funnelLabels.map((label, i) => ({
    label,
    count: funnelCounts[i],
    percent: funnelTotal > 0 ? Math.round((funnelCounts[i] / funnelTotal) * 100) : 0,
  }))

  // 即将截止：14 天内按剩余天数升序，取前 4 条
  const deadlines: DeadlineItem[] = apps
    .map((app) => ({ app, days: daysUntilDeadline(app.deadline) }))
    .filter(({ days }) => days !== null && days >= 0 && days <= 14)
    .sort((a, b) => (a.days ?? 0) - (b.days ?? 0))
    .slice(0, 4)
    .map(({ app, days }) => ({
      id: app.id,
      company: app.company,
      position: app.position,
      deadline: app.deadline ?? '',
      days: days as number,
      sourceUrl: app.sourceUrl,
      logoUrl: app.logoUrl,
    }))

  return { funnel, deadlines }
}

/** 按当前时间生成问候语 */
function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return '上午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

function formatNow(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function OverviewPage() {
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [updatedAt, setUpdatedAt] = useState('')
  // 问候区用户名：登录后自动渲染真实用户名（useAuthUser 标准接口，
  // 订阅登录态变化，登出/切换账号时自动更新；未登录兜底「同学」）
  const { displayName } = useAuthUser()
  // 漏斗与趋势的真实统计（GET /api/dashboard/stats，服务端按 user_id 聚合）；
  // null 表示接口不可用，回退本地派生/演示数据
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null)

  // 初次加载：并行拉取投递数据（统计卡/即将截止派生）与统计接口（漏斗/趋势）
  useEffect(() => {
    let cancelled = false
    fetchBoardApplications()
      .then((data) => {
        if (!cancelled) setApplications(data)
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
          setUpdatedAt(formatNow())
        }
      })
    fetchDashboardStats().then((stats) => {
      if (!cancelled) setDashboardStats(stats)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // 刷新：重新拉取投递数据、统计接口并更新「最后更新时间」
  async function handleRefresh() {
    if (refreshing) return
    setRefreshing(true)
    try {
      const [data, stats] = await Promise.all([
        fetchBoardApplications(),
        fetchDashboardStats(),
      ])
      setApplications(data)
      setDashboardStats(stats)
      setUpdatedAt(formatNow())
    } finally {
      setRefreshing(false)
    }
  }

  const overview = useMemo(() => deriveOverview(applications), [applications])
  // 统计卡：与看板页共用 deriveApplicationStats（字段/口径完全一致）
  const appStats = useMemo(
    () => deriveApplicationStats(applications),
    [applications],
  )

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1400px]">
        {/* 面包屑 */}
        <nav aria-label="面包屑" className="text-[12px] text-[#a5adbd]">
          <Link
            href="/"
            className="transition-colors duration-150 hover:text-[#2b5cff]"
          >
            首页
          </Link>
          <span aria-hidden="true" className="mx-1.5">/</span>
          <span className="text-[#5b6472]">仪表盘概览</span>
        </nav>

        {/* 问候区：问候语 + 副标题 + 最后更新与刷新 */}
        <header className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-bold leading-tight text-[#1a2030]">
              {greeting()}，{displayName}{' '}
              <span aria-hidden="true">👋</span>
            </h1>
            <p className="mt-1 text-[13px] text-[#8a93a8]">
              掌握校招动态，合理规划时间，拿下心仪的 Offer！
            </p>
          </div>
          <div className="flex items-center gap-3 text-[12px] text-[#8a93a8]">
            {updatedAt && (
              <span className="tabular-nums">最后更新：{updatedAt}</span>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#e3e7ef] bg-white px-3 text-[12.5px] font-medium text-[#5b6472] transition-colors duration-150 hover:border-[#c9d6f5] hover:text-[#2b5cff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b5cff]/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                size={13}
                aria-hidden="true"
                className={refreshing ? 'animate-spin' : undefined}
              />
              刷新
            </button>
          </div>
        </header>

        {/* 四张统计卡：与看板页共用 StatCardsRow（字段/样式/口径一致） */}
        <div className="mt-4">
          <StatCardsRow stats={appStats} loading={loading} />
        </div>

        {/* 中部：漏斗 / 趋势 / 即将截止（即将截止为最高频点击入口） */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <ConversionFunnel stages={dashboardStats?.funnel ?? overview.funnel} />
          </div>
          <div className="lg:col-span-4">
            <TrendChart series={dashboardStats?.trend ?? TREND_FALLBACK} />
          </div>
          <div className="lg:col-span-3">
            <DeadlineList items={overview.deadlines} />
          </div>
        </div>

        {/* 底部：快速操作 / 近期动态 / 校招小提示 */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* 快速操作 */}
          <section
            aria-labelledby="quick-title"
            className="rounded-xl border border-[#eef0f4] bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.06)] lg:col-span-7"
          >
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="flex size-7 items-center justify-center rounded-lg bg-[#fff3e6] text-[#ef8f1f]"
              >
                <Activity size={14} />
              </span>
              <h2 id="quick-title" className="text-[15px] font-semibold text-[#1a2030]">
                快速操作
              </h2>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {QUICK_ACTIONS.map((action) => {
                const inner = (
                  <>
                    <span
                      aria-hidden="true"
                      className={`flex size-10 items-center justify-center rounded-xl ${action.iconClassName}`}
                    >
                      <action.icon size={18} />
                    </span>
                    <span className="text-[13px] font-medium text-[#1f2533]">
                      {action.label}
                    </span>
                    <span className="text-[11px] text-[#a5adbd]">
                      {action.href ? action.sub : '建设中'}
                    </span>
                  </>
                )
                const tileClass =
                  'flex flex-col items-center gap-1.5 rounded-xl border border-[#eef0f4] bg-white px-2 py-4 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c9d6f5] hover:shadow-[0_10px_24px_-10px_rgba(43,92,255,0.3)]'
                return action.href ? (
                  <Link
                    key={action.label}
                    href={action.href}
                    className={`${tileClass} cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b5cff]/40`}
                  >
                    {inner}
                  </Link>
                ) : (
                  <div key={action.label} className={`${tileClass} opacity-55`} aria-disabled="true">
                    {inner}
                  </div>
                )
              })}
            </div>
          </section>

          {/* 近期动态 */}
          <section
            aria-labelledby="activity-title"
            className="rounded-xl border border-[#eef0f4] bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.06)] lg:col-span-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="flex size-7 items-center justify-center rounded-lg bg-[#eef3fe] text-[#2b5cff]"
                >
                  <Activity size={14} />
                </span>
                <h2 id="activity-title" className="text-[15px] font-semibold text-[#1a2030]">
                  近期动态
                </h2>
              </div>
              <Link
                href="/board"
                className="flex items-center gap-0.5 text-[12.5px] text-[#2b5cff] transition-colors duration-150 hover:text-[#1e4fe8]"
              >
                查看全部
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
            <ul className="mt-3 flex flex-col gap-3">
              {RECENT_ACTIVITIES.map((item) => (
                <li key={item.text} className="flex gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${item.dot}`}
                  />
                  <div className="min-w-0">
                    <p className="text-[12.5px] leading-relaxed text-[#3b4658]">
                      {item.text}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#a5adbd]">{item.time}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* 校招小提示 */}
          <section
            aria-labelledby="tips-title"
            className="rounded-xl border border-[#e3ecff] bg-gradient-to-br from-[#f2f6ff] to-[#eaf1ff] p-5 lg:col-span-2"
          >
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="flex size-7 items-center justify-center rounded-lg bg-white text-[#2b5cff] shadow-sm"
              >
                <Lightbulb size={14} />
              </span>
              <h2 id="tips-title" className="text-[14px] font-semibold text-[#1f3775]">
                校招小提示
              </h2>
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-[#5b6ea8]">
              提前准备，合理规划时间，祝校招顺利，拿到心仪 Offer！
            </p>
            <Link
              href="/board"
              className="mt-4 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#2b5cff] transition-colors duration-150 hover:text-[#1e4fe8]"
            >
              前往投递看板
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </section>
        </div>
      </div>
    </AppShell>
  )
}

// ============================================================
// 投递统计卡（看板页 / 仪表盘概览页共用）
// ============================================================
// 统一规范：
//   - 两页渲染同一组件 StatCardsRow，样式、字段、口径完全一致；
//   - 数据统一由 deriveApplicationStats 从投递列表（board-api 按
//     登录用户个性化拉取）派生，字段结构 ApplicationStats 即数据契约：
//     后续对接真实统计接口（如 GET /api/dashboard/stats 扩展 stats 字段）
//     时，仅需将接口返回映射为 ApplicationStats 传入 StatCardsRow，
//     页面数据处理逻辑无需改动；
//   - 较上周变化当前为静态演示，历史统计接口就绪后替换。
// ============================================================
'use client'

import { BellRing, FileText, Gift, Users, type LucideIcon } from 'lucide-react'

import { daysUntilDeadline } from '@/components/board/status'
import type { Application } from '@/mocks/applications'

/** 统计卡数据契约（四个字段与卡片一一对应） */
export interface ApplicationStats {
  /** 在投：已投出且仍在流程中（已投递/笔试/面试各环节） */
  inProgress: number
  /** 面试中：一/二/三面 + HR 面 */
  interviewing: number
  /** 已 Offer */
  offers: number
  /** 本月提醒：31 天内截止的投递数 */
  reminders: number
}

const INTERVIEW_STATUSES = ['interview_1', 'interview_2', 'interview_3', 'hr'] as const

/** 从投递列表派生统计（看板页与概览页共用的唯一口径） */
export function deriveApplicationStats(applications: Application[]): ApplicationStats {
  const count = (statuses: string[]) =>
    applications.filter((app) => statuses.includes(app.status)).length

  return {
    inProgress: count(['applied', 'written', ...INTERVIEW_STATUSES]),
    interviewing: count([...INTERVIEW_STATUSES]),
    offers: count(['offer']),
    // 本月提醒：31 天内截止
    reminders: applications.filter((app) => {
      const days = daysUntilDeadline(app.deadline)
      return days !== null && days >= 0 && days <= 31
    }).length,
  }
}

/** 较上周变化（静态演示，历史统计接口就绪后替换） */
export const STATS_WEEKLY_DELTAS = [2, 1, 1, 3] as const

interface StatCardConfig {
  label: string
  icon: LucideIcon
  iconClassName: string
}

const STAT_CARDS: StatCardConfig[] = [
  { label: '在投', icon: FileText, iconClassName: 'bg-[#eef3fe] text-[#2b5cff]' },
  { label: '面试中', icon: Users, iconClassName: 'bg-[#fff3e6] text-[#ef8f1f]' },
  { label: '已 Offer', icon: Gift, iconClassName: 'bg-[#e6f6ee] text-[#1ea35c]' },
  { label: '本月提醒', icon: BellRing, iconClassName: 'bg-[#fff8ec] text-[#f5a623]' },
]

const STAT_VALUES: (keyof ApplicationStats)[] = [
  'inProgress',
  'interviewing',
  'offers',
  'reminders',
]

interface StatCardsRowProps {
  /** 统计数据（deriveApplicationStats 派生或接口返回） */
  stats: ApplicationStats
  /** 首屏加载中：数值以占位符展示，避免闪跳 */
  loading?: boolean
}

/** 四张统计卡（在投 / 面试中 / 已 Offer / 本月提醒），两页共用同一渲染 */
export function StatCardsRow({ stats, loading = false }: StatCardsRowProps) {
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {STAT_CARDS.map((stat, index) => (
        <div
          key={stat.label}
          className="flex items-center gap-3.5 rounded-xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.06)] transition-shadow duration-200 hover:shadow-[0_6px_20px_-6px_rgba(16,24,40,0.14)]"
        >
          <span
            aria-hidden="true"
            className={`flex size-11 shrink-0 items-center justify-center rounded-lg ${stat.iconClassName}`}
          >
            <stat.icon size={20} />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] text-[#8a93a8]">{stat.label}</p>
            <p className="text-[22px] font-bold leading-tight tabular-nums text-[#1a2030]">
              {loading ? '—' : stats[STAT_VALUES[index]]}
            </p>
            <p className="text-[11px] text-[#1ea35c]">
              较上周 +{STATS_WEEKLY_DELTAS[index]}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}

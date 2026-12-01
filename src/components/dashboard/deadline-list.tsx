// 即将截止列表卡：概览页最高频点击入口。
// 每条整卡可点击：有岗位原文链接（sourceUrl）→ 新窗口打开对应岗位；
// 无链接 → 跳转 /board 投递看板查看投递详情。
// 剩余天数徽标：≤3 天红色告急，≤7 天琥珀提醒，其余中性。
'use client'

import Link from 'next/link'
import { ArrowRight, CalendarClock } from 'lucide-react'

import { cn } from '@/lib/utils'
import { resolveAvatarColor } from '@/components/board/status-visual'

export interface DeadlineItem {
  id: string
  company: string
  position: string
  /** 截止时间（展示用，yyyy-mm-dd 或带时间） */
  deadline: string
  /** 剩余天数（≥0） */
  days: number
  /** 岗位原文链接（可选） */
  sourceUrl?: string
  /** 企业 logo URL（可选，无则回退首字色块） */
  logoUrl?: string
}

function daysBadgeClass(days: number): string {
  if (days <= 3) return 'bg-[#fdecec] text-[#e5484d]'
  if (days <= 7) return 'bg-[#fff3e6] text-[#ef8f1f]'
  return 'bg-[#f1f3f8] text-[#6b7280]'
}

export function DeadlineList({ items }: { items: DeadlineItem[] }) {
  return (
    <section
      aria-labelledby="deadline-title"
      className="flex flex-col rounded-xl border border-[#eef0f4] bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.06)]"
    >
      {/* 卡头：标题 + 查看全部（跳看板） */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="flex size-7 items-center justify-center rounded-lg bg-[#fff3e6] text-[#ef8f1f]"
          >
            <CalendarClock size={14} />
          </span>
          <h2 id="deadline-title" className="text-[15px] font-semibold text-[#1a2030]">
            即将截止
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

      {/* 列表：整条可点击 */}
      {items.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-[#e3e7ef] px-3 py-6 text-center text-[12.5px] text-[#a5adbd]">
          近期没有即将截止的投递
        </p>
      ) : (
        <ul className="mt-3 flex flex-col">
          {items.map((item, index) => (
            <li key={item.id}>
              <Link
                href={item.sourceUrl ?? '/board'}
                target={item.sourceUrl ? '_blank' : undefined}
                rel={item.sourceUrl ? 'noopener noreferrer' : undefined}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors duration-150 hover:bg-[#f6f8fc]',
                  index !== items.length - 1 && 'border-b border-[#f1f3f8]',
                )}
              >
                {/* 企业图标：真实 logo 优先，回退首字色块 */}
                {item.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.logoUrl}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="size-8 shrink-0 rounded-lg border border-[#eceff5] bg-white object-contain p-1"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold text-white"
                    style={{ backgroundColor: resolveAvatarColor(item.company) }}
                  >
                    {item.company.slice(0, 1)}
                  </span>
                )}

                {/* 公司 · 岗位 + 截止时间 */}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-[#1f2533]">
                    {item.company} · {item.position}
                  </p>
                  <p className="mt-0.5 text-[11.5px] tabular-nums text-[#8a93a8]">
                    截止 {item.deadline}
                  </p>
                </div>

                {/* 剩余天数徽标 */}
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                    daysBadgeClass(item.days),
                  )}
                >
                  剩 {item.days} 天
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

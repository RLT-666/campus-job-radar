// 看板列：列头（标题 + 数量徽标）+ 卡片列表 + 空列占位（浅色主题）。
// 拖拽：整列容器注册为 droppable（id = 列 key），悬停高亮由看板页根据
// 「当前 over 列 + 流转合法性」计算后传入，本组件不持有拖拽业务规则
// （规则统一在 status.ts 的 canTransition）。
'use client'

import { useDroppable } from '@dnd-kit/core'

import { cn } from '@/lib/utils'
import type { Application } from '@/mocks/applications'
import { ApplicationCard } from './ApplicationCard'
import { COLUMN_THEMES } from './status-visual'
import type { BoardColumnConfig } from './status'

/** 拖拽悬停高亮：none 无高亮；valid 合法落点；invalid 非法落点 */
export type DropHighlight = 'none' | 'valid' | 'invalid'

interface BoardColumnProps {
  /** 列配置（含该列收录的状态集合） */
  column: BoardColumnConfig
  /** 该列已分好组的投递卡片 */
  applications: Application[]
  /** 拖拽悬停高亮状态 */
  dropHighlight?: DropHighlight
  /** 正在播放落定弹跳动画的卡片 id（page 层落位成功后设置） */
  droppingId?: string | null
  /** 点击卡片（打开详情抽屉） */
  onSelectCard?: (application: Application) => void
}

export function BoardColumn({
  column,
  applications,
  dropHighlight = 'none',
  droppingId = null,
  onSelectCard,
}: BoardColumnProps) {
  // 注册为拖拽落点：id 即列 key，data 供 onDragOver/onDragEnd 解析目标状态
  const { setNodeRef } = useDroppable({
    id: column.key,
    data: { statuses: column.statuses },
  })
  // 列主题色：六列各自配色，状态一眼可辨（status-visual.ts 单一数据源）
  const theme = COLUMN_THEMES[column.key] ?? COLUMN_THEMES.wishlist

  return (
    <section
      aria-label={`${column.title}列`}
      className={cn(
        'flex flex-col gap-2.5 rounded-xl p-3 transition-colors duration-200',
        theme.bg,
      )}
    >
      {/* 列头：主题色标题 + 数量徽标 */}
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className={cn('truncate text-[14px] font-semibold', theme.title)}>
          {column.title}
        </h2>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums shadow-sm',
            theme.badge,
          )}
        >
          {applications.length}
        </span>
      </div>

      {/* 落点区域：卡片列表 + 空列占位都在其中，空列也可作为拖放目标。
          B 呼吸光晕：合法落点时按列主题色呼吸（颜色经 --glow 注入 keyframes） */}
      <div
        ref={setNodeRef}
        style={{ '--glow': theme.glow } as React.CSSProperties}
        className={cn(
          'flex min-h-[120px] flex-col gap-2.5 rounded-lg transition-all duration-200',
          dropHighlight === 'valid' &&
            'bg-[#e9efff] ring-2 ring-[#2b5cff]/35 board-column-glow',
          dropHighlight === 'invalid' && 'bg-[#feeeee] ring-2 ring-[#e5484d]/30',
        )}
      >
        {applications.map((app) => (
          <ApplicationCard
            key={app.id}
            application={app}
            dropping={app.id === droppingId}
            onSelect={() => onSelectCard?.(app)}
          />
        ))}

        {/* 空列占位：保持列结构稳定，作为拖放目标视觉提示 */}
        {applications.length === 0 && (
          <p className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-[#cdd3de] px-3 text-center text-xs text-[#a5adbd]">
            暂无投递
          </p>
        )}
      </div>
    </section>
  )
}

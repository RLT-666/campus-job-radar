// 投递卡片：看板列内的单条投递展示（浅色主题，带立体感与 hover 交互）。
// 结构说明：
//   - CompanyLogo：真实企业图标（数据带 logoUrl 时渲染 <img>），
//     加载失败或无 logo 时回退为品牌色首字色块；
//   - CardFace：纯展示层（logo + 公司/岗位 + 日期 + 轮次标签），
//     看板列与拖拽 DragOverlay 克隆共用；
//   - ApplicationCard：为 CardFace 包装 dnd-kit 拖拽能力，整卡可拖拽。
// 立体感与交互设计：
//   - 默认双层阴影（近投影 + 远环境影）营造卡片厚度；
//   - hover 移入：上浮 + 阴影加深 + 边框着色 + logo 微放大，移出复位；
//   - 拖动中本体降低透明度，由看板页用 DragOverlay 渲染带加深阴影的克隆。
'use client'

import { useState } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { cn } from '@/lib/utils'
import type { Application } from '@/mocks/applications'
import { resolveAvatarColor, STATUS_GLOW, STATUS_TAGS } from './status-visual'
import { DeadlineBadge } from './DeadlineBadge'

interface CompanyLogoProps {
  company: string
  logoUrl?: string
  logoColor?: string
}

/** 企业图标：真实 logo 优先，加载失败回退品牌色首字色块 */
function CompanyLogo({ company, logoUrl, logoColor }: CompanyLogoProps) {
  const [logoFailed, setLogoFailed] = useState(false)

  if (logoUrl && !logoFailed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt=""
        aria-hidden="true"
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setLogoFailed(true)}
        className="size-9 shrink-0 rounded-lg border border-[#eef0f4] bg-white object-contain p-1 transition-transform duration-200 group-hover/card:scale-110"
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-lg text-[15px] font-bold text-white shadow-[0_2px_6px_-1px_rgba(16,24,40,0.25)] transition-transform duration-200 group-hover/card:scale-110"
      style={{ backgroundColor: resolveAvatarColor(company, logoColor) }}
    >
      {company.slice(0, 1)}
    </span>
  )
}

interface CardFaceProps {
  application: Application
  /** 外部追加的样式：拖拽克隆层用它叠加加深阴影/微旋转 */
  className?: string
  /** 内联样式：可拖拽卡片用它设置 touch-action */
  style?: React.CSSProperties
  /** 落定弹跳：拖拽成功落位后的短促回弹动画（page 层 260ms 后复位） */
  dropping?: boolean
  /** 点击卡片打开详情抽屉（拖拽激活距离 6px，点击不冲突） */
  onSelect?: () => void
  /** dnd-kit 的落点 ref（React 19 函数组件可直接接收 ref prop） */
  ref?: React.Ref<HTMLDivElement>
}

/** 卡片纯展示层：列内卡片与拖拽克隆共用同一视觉 */
export function CardFace({
  application,
  className,
  style,
  dropping,
  onSelect,
  ref,
}: CardFaceProps) {
  const tag = STATUS_TAGS[application.status]

  return (
    <div
      ref={ref}
      style={style}
      onClick={onSelect}
      className={cn(
        'group/card flex cursor-grab flex-col rounded-xl border border-[#eceff5] bg-white p-4 transition-all duration-200',
        // 立体感：近投影 + 远环境影双层阴影
        'shadow-[0_2px_6px_-2px_rgba(16,24,40,0.14),0_4px_16px_-4px_rgba(16,24,40,0.08)]',
        // B hover 彩色光晕：上浮微放大 + 透出所属列主题色柔光（颜色随状态变化）
        'hover:-translate-y-1.5 hover:scale-[1.02] hover:border-[#c9d6f5]',
        STATUS_GLOW[application.status],
        // C 按压回弹：按下缩小时阴影收拢，松手由 transition 复位（active 优先级高于 hover）
        'active:scale-[0.97] active:shadow-[0_2px_8px_-2px_rgba(16,24,40,0.18)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b5cff]/40',
        'active:cursor-grabbing',
        // C 落定弹跳：拖拽成功落位后的短促回弹
        dropping && 'board-drop-bounce',
        className,
      )}
    >
      {/* 公司 logo（真实企业标志） */}
      <CompanyLogo
        company={application.company}
        logoUrl={application.logoUrl}
        logoColor={application.logoColor}
      />

      {/* 公司 + 岗位 */}
      <p className="mt-2.5 truncate text-[15px] font-semibold leading-snug text-[#1f2533]">
        {application.company}
      </p>
      <p className="mt-0.5 truncate text-[12.5px] text-[#8a93a8]">
        {application.position}
      </p>

      {/* 日期 + 截止倒计时 + 轮次标签 */}
      {(application.updatedAt || application.deadline) && (
        <div className="mt-1.5 flex items-center gap-2">
          {application.updatedAt && (
            <span className="text-[11px] tabular-nums text-[#a5adbd]">
              {application.updatedAt}
            </span>
          )}
          <DeadlineBadge deadline={application.deadline} />
        </div>
      )}
      <span
        className={cn(
          'mt-2.5 w-fit rounded-md px-2 py-0.5 text-[11px] font-medium transition-transform duration-200 group-hover/card:translate-x-0.5',
          tag.className,
        )}
      >
        {tag.label}
      </span>
    </div>
  )
}

/** 看板列内的可拖拽卡片：整卡注册为 draggable，点击打开详情抽屉 */
export function ApplicationCard({
  application,
  dropping = false,
  onSelect,
}: {
  application: Application
  dropping?: boolean
  onSelect?: () => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: application.id,
    // data 随拖拽事件携带卡片信息，供看板页 DragOverlay 渲染克隆与流转校验
    data: { application },
  })

  return (
    <CardFace
      application={application}
      dropping={dropping}
      onSelect={onSelect}
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ touchAction: 'none' }}
      className={cn(isDragging && 'opacity-30')}
    />
  )
}

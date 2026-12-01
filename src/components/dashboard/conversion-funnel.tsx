// 投递转化漏斗卡：左侧梯形漏斗 + 右侧各环节转化率横条。
// 数据由概览页从投递看板数据派生（cumulative 口径，见 page.tsx deriveOverview）。
// 纯 CSS 实现（宽度 + 渐变），不引入图表库，与现有技术栈保持一致。
'use client'

import { Filter } from 'lucide-react'

export interface FunnelStage {
  label: string
  count: number
  /** 相对第一环节（想投）的百分比 */
  percent: number
}

// 漏斗层配色：深→浅蓝渐变（后段浅色底配深色文字保证可读）
const FUNNEL_COLORS = [
  '#1d4ed8',
  '#2b5cff',
  '#4d74ff',
  '#6f8fff',
  '#93aaff',
  '#b3c3ff',
  '#cddaff',
] as const

function barTextClass(index: number): string {
  return index < 4 ? 'text-white' : 'text-[#31406b]'
}

export function ConversionFunnel({ stages }: { stages: FunnelStage[] }) {
  return (
    <section
      aria-labelledby="funnel-title"
      className="flex flex-col rounded-xl border border-[#eef0f4] bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.06)] transition-shadow duration-200 hover:shadow-[0_8px_24px_-8px_rgba(16,24,40,0.16)]"
    >
      {/* 卡头 */}
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="flex size-7 items-center justify-center rounded-lg bg-[#eef3fe] text-[#2b5cff] transition-transform duration-200"
        >
          <Filter size={14} />
        </span>
        <h2 id="funnel-title" className="text-[15px] font-semibold text-[#1a2030]">
          投递转化漏斗
        </h2>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-[1.2fr_1fr]">
        {/* 左：梯形漏斗（宽度按百分比，居中收窄）。
            行 hover：整行高亮 + 层数微放大变亮 + 百分比着色（title 提供悬停提示） */}
        <div className="flex flex-col gap-1.5" role="list" aria-label="投递转化漏斗">
          {stages.map((stage, index) => (
            <div
              key={stage.label}
              role="listitem"
              title={`${stage.label} ${stage.count} 人，占比 ${stage.percent}%`}
              className="group/row -mx-2 flex items-center gap-2 rounded-lg px-2 py-0.5 transition-colors duration-150 hover:bg-[#f6f8fc]"
            >
              <span className="w-9 shrink-0 text-right text-[12px] text-[#5b6472] transition-colors duration-150 group-hover/row:text-[#2b5cff]">
                {stage.label}
              </span>
              <div className="flex min-w-0 flex-1 justify-center">
                <div
                  className="flex h-7 items-center justify-center rounded-[4px] text-[12px] font-semibold tabular-nums transition-all duration-200 group-hover/row:scale-x-[1.04] group-hover/row:brightness-110"
                  style={{
                    width: `${Math.max(stage.percent, 12)}%`,
                    backgroundColor: FUNNEL_COLORS[index % FUNNEL_COLORS.length],
                    animationDelay: `${index * 60}ms`,
                  }}
                >
                  <span className={barTextClass(index)}>{stage.count}</span>
                </div>
              </div>
              <span className="w-11 shrink-0 text-right text-[11.5px] tabular-nums text-[#8a93a8] transition-colors duration-150 group-hover/row:font-semibold group-hover/row:text-[#2b5cff]">
                {stage.percent}%
              </span>
            </div>
          ))}
        </div>

        {/* 右：各环节转化率横条（入场从左向右生长，行 hover 同步高亮） */}
        <div className="flex flex-col justify-center gap-2.5" aria-label="各环节转化率">
          {stages.map((stage, index) => (
            <div
              key={stage.label}
              title={`${stage.label}转化率 ${stage.percent}%`}
              className="group/rate flex items-center gap-2 rounded-lg transition-colors duration-150 hover:bg-[#f6f8fc]"
            >
              <span className="w-9 shrink-0 text-right text-[12px] text-[#5b6472] transition-colors duration-150 group-hover/rate:text-[#2b5cff]">
                {stage.label}
              </span>
              <div
                className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[#eef1f7]"
                role="meter"
                aria-valuenow={stage.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${stage.label}转化率`}
              >
                <div
                  className="bar-grow h-full rounded-full bg-gradient-to-r from-[#2b5cff] to-[#6f8fff] transition-[filter] duration-150 group-hover/rate:brightness-110"
                  style={{
                    width: `${stage.percent}%`,
                    animationDelay: `${index * 60}ms`,
                  }}
                />
              </div>
              <span className="w-10 shrink-0 text-right text-[11.5px] tabular-nums text-[#8a93a8] transition-colors duration-150 group-hover/rate:font-semibold group-hover/rate:text-[#2b5cff]">
                {stage.percent}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

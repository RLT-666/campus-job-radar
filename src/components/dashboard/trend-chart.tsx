// 近十二周投递趋势卡（双周粒度）：投递数 / 面试数双折线 SVG 图。
// 手写 SVG（折线 + 渐变面积 + 数据点），不引入图表库；
// 数据由统计接口 GET /api/dashboard/stats 服务端按 14 天周期聚合传入
// （接口失败时页面层回退演示数据）。
// 交互：
//   - 列 hover：周期命中区触发引导线 + 数据点放大 + tooltip（区间 / 投递数 / 面试数）；
//   - 入场：折线从左向右描绘（trend-draw，reduced-motion 下关闭）。
'use client'

import { useMemo, useState } from 'react'
import { TrendingUp } from 'lucide-react'

export interface TrendSeries {
  /** x 轴标签（如 4/08、4/15） */
  weeks: string[]
  applied: number[]
  interviews: number[]
}

// 绘图区几何参数（viewBox 坐标系）
const W = 340
const H = 170
const PAD = { top: 16, right: 18, bottom: 26, left: 30 }

function buildPoints(values: number[], yMax: number): [number, number][] {
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  return values.map((v, i) => {
    const x =
      PAD.left +
      (values.length === 1 ? innerW / 2 : (innerW * i) / (values.length - 1))
    const y = PAD.top + innerH - (innerH * v) / yMax
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10]
  })
}

function toPath(points: [number, number][]): string {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x},${y}`).join(' ')
}

function toArea(points: [number, number][], baseY: number): string {
  const line = toPath(points)
  const last = points[points.length - 1]
  const first = points[0]
  return `${line} L${last[0]},${baseY} L${first[0]},${baseY} Z`
}

export function TrendChart({ series }: { series: TrendSeries }) {
  // 悬停命中的周下标：控制引导线 / 数据点放大 / tooltip
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const yMax = useMemo(
    () =>
      Math.max(
        5,
        Math.ceil(Math.max(...series.applied, ...series.interviews) / 5) * 5,
      ),
    [series],
  )
  const appliedPts = useMemo(
    () => buildPoints(series.applied, yMax),
    [series, yMax],
  )
  const interviewPts = useMemo(
    () => buildPoints(series.interviews, yMax),
    [series, yMax],
  )
  const baseY = H - PAD.bottom

  // 网格：4 条水平线 + y 轴刻度
  const gridYs = [0, 1, 2, 3, 4].map((i) => ({
    y: PAD.top + ((baseY - PAD.top) * i) / 4,
    label: Math.round(yMax - (yMax * i) / 4),
  }))

  // 列命中区宽度（均分绘图区）
  const hitW = (W - PAD.left - PAD.right) / series.weeks.length

  // tooltip 位置：跟随命中点，靠近右缘时左翻避免溢出
  const activeX = activeIndex !== null ? appliedPts[activeIndex][0] : 0
  const activeY = activeIndex !== null
    ? Math.min(appliedPts[activeIndex][1], interviewPts[activeIndex][1])
    : 0
  const tooltipFlip = activeX > W - 120
  const tooltipX = tooltipFlip ? activeX - 10 : activeX + 10
  const tooltipAnchor = tooltipFlip ? 'end' : 'start'

  return (
    <section
      aria-labelledby="trend-title"
      className="flex flex-col rounded-xl border border-[#eef0f4] bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.06)] transition-shadow duration-200 hover:shadow-[0_8px_24px_-8px_rgba(16,24,40,0.16)]"
    >
      {/* 卡头：标题 + 图例 */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="flex size-7 items-center justify-center rounded-lg bg-[#eef3fe] text-[#2b5cff]"
          >
            <TrendingUp size={14} />
          </span>
          <h2 id="trend-title" className="text-[15px] font-semibold text-[#1a2030]">
            近十二周投递趋势
          </h2>
        </div>
        <div className="flex items-center gap-3 text-[11.5px] text-[#5b6472]">
          <span className="flex items-center gap-1">
            <span aria-hidden="true" className="size-2 rounded-full bg-[#2b5cff]" />
            投递数
          </span>
          <span className="flex items-center gap-1">
            <span aria-hidden="true" className="size-2 rounded-full bg-[#1ea35c]" />
            面试数
          </span>
        </div>
      </div>

      {/* SVG 双折线：列命中区承载 hover 交互 */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-3 w-full"
        role="img"
        aria-label={`近六周投递趋势：投递数 ${series.applied.join('、')}；面试数 ${series.interviews.join('、')}`}
        onMouseLeave={() => setActiveIndex(null)}
      >
        <defs>
          <linearGradient id="trend-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2b5cff" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#2b5cff" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* 网格与 y 轴刻度 */}
        {gridYs.map(({ y, label }) => (
          <g key={y}>
            <line
              x1={PAD.left}
              y1={y}
              x2={W - PAD.right}
              y2={y}
              stroke="#eef1f7"
              strokeWidth="1"
            />
            <text x={PAD.left - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#a5adbd">
              {label}
            </text>
          </g>
        ))}

        {/* x 轴双周区间标签（hover 周期着色强调，字号收敛防重叠） */}
        {series.weeks.map((week, i) => (
          <text
            key={week}
            x={appliedPts[i][0]}
            y={H - 8}
            textAnchor="middle"
            fontSize="8"
            fill={activeIndex === i ? '#2b5cff' : '#a5adbd'}
            fontWeight={activeIndex === i ? '600' : '400'}
          >
            {week}
          </text>
        ))}

        {/* hover 引导线（命中周高亮） */}
        {activeIndex !== null && (
          <line
            x1={activeX}
            y1={PAD.top}
            x2={activeX}
            y2={baseY}
            stroke="#2b5cff"
            strokeOpacity="0.25"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {/* 投递数：面积 + 折线 + 数据点（hover 点放大） */}
        <path d={toArea(appliedPts, baseY)} fill="url(#trend-area)" />
        <path
          d={toPath(appliedPts)}
          fill="none"
          stroke="#2b5cff"
          strokeWidth="2"
          strokeLinecap="round"
          className="trend-draw"
        />
        {appliedPts.map(([x, y], i) => (
          <circle
            key={`a-${i}`}
            cx={x}
            cy={y}
            r={activeIndex === i ? 4 : 2.5}
            fill="#fff"
            stroke="#2b5cff"
            strokeWidth="1.5"
            className="transition-all duration-150"
          />
        ))}

        {/* 面试数：折线 + 数据点 */}
        <path
          d={toPath(interviewPts)}
          fill="none"
          stroke="#1ea35c"
          strokeWidth="2"
          strokeLinecap="round"
          className="trend-draw"
        />
        {interviewPts.map(([x, y], i) => (
          <circle
            key={`i-${i}`}
            cx={x}
            cy={y}
            r={activeIndex === i ? 4 : 2.5}
            fill="#fff"
            stroke="#1ea35c"
            strokeWidth="1.5"
            className="transition-all duration-150"
          />
        ))}

        {/* 末点数值标注（图上只标最新值，避免拥挤） */}
        <text
          x={appliedPts[appliedPts.length - 1][0]}
          y={appliedPts[appliedPts.length - 1][1] - 8}
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill="#2b5cff"
        >
          {series.applied[series.applied.length - 1]}
        </text>
        <text
          x={interviewPts[interviewPts.length - 1][0] - 12}
          y={interviewPts[interviewPts.length - 1][1] - 8}
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill="#1ea35c"
        >
          {series.interviews[series.interviews.length - 1]}
        </text>

        {/* hover tooltip：双周区间 + 投递数 + 面试数 */}
        {activeIndex !== null && (
          <g pointerEvents="none">
            <rect
              x={tooltipFlip ? tooltipX - 100 : tooltipX - 6}
              y={Math.max(activeY - 58, 2)}
              width="106"
              height="48"
              rx="8"
              fill="#1f2533"
              fillOpacity="0.92"
            />
            <text
              x={tooltipFlip ? tooltipX - 4 : tooltipX}
              y={Math.max(activeY - 58, 2) + 15}
              textAnchor={tooltipAnchor}
              fontSize="9.5"
              fontWeight="600"
              fill="#ffffff"
            >
              {series.weeks[activeIndex]}
            </text>
            <text
              x={tooltipFlip ? tooltipX - 4 : tooltipX}
              y={Math.max(activeY - 58, 2) + 29}
              textAnchor={tooltipAnchor}
              fontSize="9.5"
              fill="#9db4ff"
            >
              投递数 {series.applied[activeIndex]}
            </text>
            <text
              x={tooltipFlip ? tooltipX - 4 : tooltipX}
              y={Math.max(activeY - 58, 2) + 42}
              textAnchor={tooltipAnchor}
              fontSize="9.5"
              fill="#7fd8a8"
            >
              面试数 {series.interviews[activeIndex]}
            </text>
          </g>
        )}

        {/* 列命中区：透明矩形承载 hover（在最后渲染，保证命中优先） */}
        {series.weeks.map((week, i) => (
          <rect
            key={`hit-${week}`}
            x={PAD.left + hitW * i}
            y={PAD.top}
            width={hitW}
            height={baseY - PAD.top}
            fill="transparent"
            className="cursor-pointer"
            onMouseEnter={() => setActiveIndex(i)}
          />
        ))}
      </svg>
    </section>
  )
}

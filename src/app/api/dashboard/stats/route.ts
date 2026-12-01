// ============================================================
// 仪表盘统计接口：GET /api/dashboard/stats
// ============================================================
// 按登录用户（user_id 个性化）从 applications 表服务端聚合：
//   - funnel：投递转化漏斗（累计口径，与前端本地派生 deriveOverview 一致）
//   - trend：近十二周投递数 / 面试数（双周粒度，按 created_at 每 14 天
//     一个周期聚合，桶按周一锚定两两对齐）
// 契约现状：
//   - applications 状态枚举为 5 态（todo/applied/interview/offer/rejected），
//     漏斗累计口径按此折算；后端升级 9 态后仅需扩 statuses 集合；
//   - 面试数暂按「当前处于面试环节 + 创建周期」近似统计，events 表
//     （状态到达时间）落地后改为按到达周期精确统计。
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/** 漏斗环节定义（累计口径：后一环节包含前一环节已到达者） */
const FUNNEL_LABELS = ['想投', '已投', '笔试', '一面', '二面', 'HR面', 'Offer'] as const

/** 契约 5 态计数（含 9 态前瞻键，DB 升级后自动生效） */
function countStatuses(rows: { status: string }[], statuses: string[]): number {
  return rows.filter((row) => statuses.includes(row.status)).length
}

function buildFunnel(rows: { status: string }[]) {
  const total = rows.length
  const n = {
    todo: countStatuses(rows, ['todo', 'wishlist']),
    written: countStatuses(rows, ['written']),
    interview: countStatuses(rows, ['interview', 'interview_1', 'interview_2', 'interview_3', 'hr']),
    offer: countStatuses(rows, ['offer']),
  }
  const counts = [
    n.todo,
    total - n.todo,
    n.written + n.interview + n.offer,
    n.interview + n.offer,
    n.interview + n.offer,
    n.interview + n.offer,
    n.offer,
  ]
  return FUNNEL_LABELS.map((label, i) => ({
    label,
    count: counts[i],
    percent: total > 0 ? Math.round((counts[i] / total) * 100) : 0,
  }))
}

/** 周起始（周一 00:00） */
function weekStart(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

/** 双周桶：6 个 14 天周期（覆盖近 12 周），桶边界与周一两两对齐 */
const BUCKET_COUNT = 6
const MS_WEEK = 7 * 24 * 60 * 60 * 1000

function fmtDay(d: Date): string {
  return `${d.getMonth() + 1}/${String(d.getDate()).padStart(2, '0')}`
}

function buildTrend(rows: { status: string; created_at: string }[]) {
  const currentMs = weekStart(new Date()).getTime()
  const applied = Array<number>(BUCKET_COUNT).fill(0)
  const interviews = Array<number>(BUCKET_COUNT).fill(0)

  // 桶标签：按起始周一升序，格式「起始-结束」（14 天区间，完整无重叠）
  const weeks: string[] = []
  for (let k = BUCKET_COUNT - 1; k >= 0; k--) {
    const start = new Date(currentMs - (2 * k + 1) * MS_WEEK)
    const end = new Date(start.getTime() + (14 - 1) * 24 * 60 * 60 * 1000)
    weeks.push(`${fmtDay(start)}-${fmtDay(end)}`)
  }

  const interviewStatuses = ['interview', 'interview_1', 'interview_2', 'interview_3', 'hr']
  for (const row of rows) {
    if (!row.created_at) continue
    // 创建所在周（周一锚定）距今多少周 → 折算双周桶（floor(weeksAgo/2)）
    const ws = weekStart(new Date(row.created_at)).getTime()
    const weeksAgo = Math.round((currentMs - ws) / MS_WEEK)
    const k = Math.floor(weeksAgo / 2)
    if (k < 0 || k >= BUCKET_COUNT) continue
    const bucket = BUCKET_COUNT - 1 - k
    applied[bucket] += 1
    if (interviewStatuses.includes(row.status)) interviews[bucket] += 1
  }

  return { weeks, applied, interviews }
}

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }

  const { data, error } = await supabase
    .from('applications')
    .select('status, created_at')
    .eq('user_id', user.id)

  if (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 },
    )
  }

  const rows = (data ?? []) as { status: string; created_at: string }[]
  return NextResponse.json({
    success: true,
    data: {
      funnel: buildFunnel(rows),
      trend: buildTrend(rows),
    },
  })
}

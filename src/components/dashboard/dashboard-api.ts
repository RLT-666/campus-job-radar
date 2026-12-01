// ============================================================
// 仪表盘数据访问适配层（UI 与统计接口之间的唯一边界）
// ============================================================
// fetchDashboardStats → GET /api/dashboard/stats（服务端按登录用户
// user_id 聚合投递转化漏斗与近十二周趋势，见 api/dashboard/stats/route.ts）。
//
// 降级策略：接口失败（未登录 / 网络异常 / 5xx）返回 null，
// 页面层回退到本地派生（漏斗，由看板数据计算）与演示数据（趋势），
// 保证页面可演示；接口可用时漏斗与趋势均为真实落库数据。
// ============================================================

import type { FunnelStage } from './conversion-funnel'
import type { TrendSeries } from './trend-chart'

export interface DashboardStats {
  funnel: FunnelStage[]
  trend: TrendSeries
}

/** 拉取仪表盘统计（漏斗 + 趋势）；失败返回 null 由页面层降级 */
export async function fetchDashboardStats(): Promise<DashboardStats | null> {
  try {
    const res = await fetch('/api/dashboard/stats', { cache: 'no-store' })
    if (!res.ok) throw new Error(`GET /api/dashboard/stats ${res.status}`)
    const json = (await res.json()) as {
      success: boolean
      message?: string
      data?: { funnel: FunnelStage[]; trend: TrendSeries }
    }
    if (!json.success || !json.data) {
      throw new Error(json.message ?? '接口返回失败')
    }
    return json.data
  } catch (error) {
    // 未登录 / 接口异常：返回 null，页面回退本地派生与演示数据
    console.warn('[overview] 统计接口不可用，漏斗回退本地派生、趋势回退演示数据', error)
    return null
  }
}

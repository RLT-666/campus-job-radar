// ============================================================
// 看板数据访问适配层（UI 与数据源之间的唯一边界）
// ============================================================
// 真实接口（已接通，等团队爬虫数据落库后即可展示个性化数据）：
//   1. fetchBoardApplications → GET    /api/applications（服务端按登录用户
//      user_id 查询 applications 表，天然个性化）
//   2. createApplication      → POST   /api/applications
//   3. moveApplicationStatus  → PATCH  /api/applications/:id
//
// 状态枚举映射（契约现状）：后端 schema（lib/schema.ts）暂为 5 态
//   todo / applied / interview / offer / rejected，
// 看板 UI 为 9 态（见 status.ts，4 个面试态归并到「面试中」列）。
// 读取时 5 态 → 9 态展开；写入时 9 态 → 5 态收敛（面试环节统一为 interview）。
// 该差异已列入「契约对齐清单」，后端升级为 9 态后仅需调整映射表。
//
// 企业 logo 契约：applications 行内若带 logo_url 直接使用；
// 仅带 company_domain 时用 companyLogoUrl() 拼装公共 favicon 服务；
// 两者都无则卡片回退首字色块。爬虫落库后补齐列即可生效。
//
// 过渡期降级策略（demo 模式）：
//   - 列表接口失败或落库数据为空时，降级返回本地 mock，保证看板可演示；
//   - demo 模式下写操作仅在本地生效（不发请求），避免每次拖拽都报错回滚；
//   - 接口有真实数据时所有读写走真实接口，写失败抛异常触发页面回滚。
// ============================================================

import type { ApplicationFormValues } from '@/app/board/application-form.schema'
import { companyLogoUrl } from './status-visual'
import {
  mockApplications,
  type Application,
} from '@/mocks/applications'
import type { ApplicationStatus } from './status'
import {
  appendMockEvent,
  getMockEvents,
  seedMockEvents,
  type TimelineEvent,
} from './mock-events'

// ---------- 状态枚举映射：契约 5 态 ↔ 看板 9 态 ----------

/** 契约状态（写入后端的取值） */
type ApiStatus = 'todo' | 'applied' | 'interview' | 'offer' | 'rejected'

/** 读取映射：契约 5 态 → 看板 9 态（含 9 态自身，兼容后端升级后的直传） */
const API_TO_UI: Record<string, ApplicationStatus> = {
  todo: 'wishlist',
  applied: 'applied',
  interview: 'interview_1',
  offer: 'offer',
  rejected: 'rejected',
  // 后端升级为 9 态后的直传映射（前瞻，避免再改此文件）
  wishlist: 'wishlist',
  written: 'written',
  interview_1: 'interview_1',
  interview_2: 'interview_2',
  interview_3: 'interview_3',
  hr: 'hr',
}

/** 写入映射：看板 9 态 → 契约 5 态（面试环节统一收敛为 interview） */
const UI_TO_API: Record<ApplicationStatus, ApiStatus> = {
  wishlist: 'todo',
  applied: 'applied',
  written: 'interview',
  interview_1: 'interview',
  interview_2: 'interview',
  interview_3: 'interview',
  hr: 'interview',
  offer: 'offer',
  rejected: 'rejected',
}

// ---------- 行映射：applications 表行 → 前端卡片 ----------

function mapRowToApplication(row: Record<string, unknown>): Application {
  // logo 契约：logo_url 优先，其次 company_domain 拼装公共 favicon 服务
  const domain = typeof row.company_domain === 'string' ? row.company_domain : ''
  const logoUrl =
    typeof row.logo_url === 'string' && row.logo_url
      ? row.logo_url
      : domain
        ? companyLogoUrl(domain)
        : undefined

  const updated =
    typeof row.updated_at === 'string'
      ? row.updated_at.slice(0, 10)
      : typeof row.created_at === 'string'
        ? row.created_at.slice(0, 10)
        : undefined

  return {
    id: String(row.id ?? ''),
    company: String(row.company ?? ''),
    position: String(row.position ?? ''),
    channel: String(row.channel ?? ''),
    status: API_TO_UI[String(row.status)] ?? 'wishlist',
    salaryRange:
      typeof row.salary_range === 'string' ? row.salary_range : undefined,
    deadline: typeof row.deadline === 'string' ? row.deadline : undefined,
    notes: typeof row.note === 'string' ? row.note
      : typeof row.notes === 'string' ? row.notes : undefined,
    updatedAt: updated,
    logoUrl,
    // 岗位原文链接（jobs 契约扩展后落库 source_url 即生效）
    sourceUrl:
      typeof row.source_url === 'string' ? row.source_url
      : typeof row.job_url === 'string' ? row.job_url : undefined,
  }
}

// ---------- demo 模式标记：列表接口无真实数据时置位，写操作仅本地生效 ----------
let demoMode = true

/** 拉取当前用户的投递卡片列表（服务端按登录用户 user_id 个性化查询） */
export async function fetchBoardApplications(): Promise<Application[]> {
  try {
    const res = await fetch('/api/applications', { cache: 'no-store' })
    if (!res.ok) throw new Error(`GET /api/applications ${res.status}`)
    const json = (await res.json()) as {
      success: boolean
      message?: string
      data?: Record<string, unknown>[]
    }
    if (!json.success) throw new Error(json.message ?? '接口返回失败')

    const rows = json.data ?? []
    if (rows.length === 0) {
      // 已登录但爬虫数据尚未落库：降级 mock 展示，避免空看板无法演示样式
      console.info('[board] 投递表暂无数据，使用演示数据（爬虫落库后自动切换）')
      demoMode = true
      return mockApplications
    }
    demoMode = false
    return rows.map(mapRowToApplication)
  } catch (error) {
    // 未登录 / 接口异常：降级 mock，保证看板可演示
    console.warn('[board] 投递接口不可用，使用演示数据', error)
    demoMode = true
    return mockApplications
  }
}

/** 本地构造演示卡片（demo 模式下使用，不落库） */
function buildDemoApplication(values: ApplicationFormValues): Application {
  return {
    id: crypto.randomUUID(),
    company: values.company,
    position: values.position,
    channel: values.channel,
    salaryRange: values.salaryRange || undefined,
    status: values.status,
    deadline: values.deadline || undefined,
    notes: values.notes || undefined,
    updatedAt: new Date().toISOString().slice(0, 10),
  }
}

/**
 * 新建投递卡片。
 * 真实模式：POST /api/applications（契约暂只收 company/position/channel/status/note，
 * salaryRange/deadline 待契约扩展后补传）；失败抛异常，弹窗保持打开并提示。
 * demo 模式：本地生成临时 id（crypto.randomUUID），不落库。
 */
export async function createApplication(
  values: ApplicationFormValues,
): Promise<Application> {
  if (demoMode) {
    const demo = buildDemoApplication(values)
    appendMockEvent(demo.id, {
      id: crypto.randomUUID(),
      type: demo.status,
      occurredAt: new Date().toISOString(),
      note: '投递创建',
    })
    return demo
  }

  const res = await fetch('/api/applications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      company: values.company,
      position: values.position,
      channel: values.channel,
      status: UI_TO_API[values.status],
      note: values.notes || undefined,
    }),
  })
  if (!res.ok) throw new Error(`POST /api/applications ${res.status}`)
  const json = (await res.json()) as {
    success: boolean
    message?: string
    data?: Record<string, unknown>
  }
  if (!json.success || !json.data) {
    throw new Error(json.message ?? '创建失败')
  }
  const created = mapRowToApplication(json.data)
  // 本地时间线：记录「投递创建」事件（events 契约落地前的过渡实现）
  appendMockEvent(created.id, {
    id: crypto.randomUUID(),
    type: created.status,
    occurredAt: new Date().toISOString(),
    note: '投递创建',
  })
  return created
}

/**
 * 状态流转（拖拽落列后调用）。
 * 真实模式：PATCH /api/applications/:id，from 供服务端做状态冲突校验
 * （契约错误码约定：409 冲突）；非 2xx 抛异常触发页面层回滚。
 * demo 模式：仅本地生效，不落库。
 */
export async function moveApplicationStatus(
  id: string,
  _from: ApplicationStatus,
  to: ApplicationStatus,
): Promise<void> {
  // from 目前仅作为注释语义保留（服务端冲突校验待 409 契约落地后启用）
  void _from
  // 本地时间线：记录流转事件（events 契约落地前驱动抽屉时间线）
  appendMockEvent(id, {
    id: crypto.randomUUID(),
    type: to,
    occurredAt: new Date().toISOString(),
  })
  if (demoMode) {
    void id
    void to
    return
  }

  const res = await fetch(`/api/applications/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: UI_TO_API[to] }),
  })
  if (!res.ok) throw new Error(`PATCH /api/applications/${id} ${res.status}`)
  const json = (await res.json()) as { success: boolean; message?: string }
  if (!json.success) throw new Error(json.message ?? '状态更新失败')
}

/**
 * 保存卡片笔记。
 * 契约现状：updateApplicationSchema 暂只支持 status/sort_order，
 * note 更新待契约扩展（已列入「契约对齐清单」），当前仅本地生效
 * （页面层做乐观更新，失败回滚）。
 */
export async function saveApplicationNotes(
  id: string,
  notes: string,
): Promise<void> {
  void id
  void notes
}

/** 删除投递卡片（页面层乐观派发 DELETE）。 */
export async function deleteApplication(id: string): Promise<void> {
  void id
}

/**
 * 拉取卡片环节时间线（按发生时间倒序）。
 * events 契约（GET /:id/events）落地前由本地存储驱动：
 * 首次查看时以卡片当前状态播种「投递创建」事件，之后由
 * create/move 追加流转记录。
 */
export async function fetchApplicationEvents(
  application: Pick<Application, 'id' | 'status' | 'updatedAt'>,
): Promise<TimelineEvent[]> {
  seedMockEvents(application.id, [
    {
      id: crypto.randomUUID(),
      type: application.status,
      occurredAt: application.updatedAt
        ? new Date(application.updatedAt).toISOString()
        : new Date().toISOString(),
      note: '投递创建',
    },
  ])
  return getMockEvents(application.id)
}

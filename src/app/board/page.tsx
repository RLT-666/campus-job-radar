// ============================================================
// 看板页：投递看板（浅色主题，按 UI 设计图实现）
// ============================================================
// 数据流：适配层 board-api → 纯 reducer board-reducer → 列/卡片组件
// （乐观更新 / 回滚 / 状态机校验 / 埋点沿用原数据层逻辑，仅重写视觉层）。
//
// 结构：
//   AppShell（左侧导航 + 顶部搜索栏）
//     ├─ 面包屑：首页 / 投递看板
//     ├─ 页头：标题 + 副标题 + 「新建卡片」主操作
//     ├─ 六列看板：意向 / 已投递 / 笔试测评 / 面试中（4 个面试态归并）/ Offer / 未通过
//     ├─ 卡片详情抽屉：点击卡片打开（笔记编辑 / 环节时间线 / 删除二次确认）
//     └─ 底部统计：共投 / 笔试中 / 面试中 / Offer（含较上周变化）
//
// 拖拽：dnd-kit 编排，拖动中的卡片由 DragOverlay 渲染加深阴影的克隆
// （提示可落位），悬停列按流转合法性高亮（蓝=可放、红=不可放）。
// ============================================================
'use client'

import { useEffect, useReducer, useRef, useState } from 'react'
import Link from 'next/link'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  ClipboardPen,
  FileText,
  Gift,
  Loader2,
  Plus,
  Users,
  type LucideIcon,
} from 'lucide-react'

import { AppShell } from '@/components/board/AppShell'
import { BoardColumn, type DropHighlight } from '@/components/board/BoardColumn'
import { CardFace } from '@/components/board/ApplicationCard'
import { ApplicationDrawer } from '@/components/board/ApplicationDrawer'
import { CreateApplicationModal } from '@/components/board/CreateApplicationModal'
import {
  createApplication,
  deleteApplication,
  fetchApplicationEvents,
  fetchBoardApplications,
  moveApplicationStatus,
  saveApplicationNotes,
} from '@/components/board/board-api'
import type { TimelineEvent } from '@/components/board/mock-events'
import { boardReducer } from '@/components/board/board-reducer'
import {
  BOARD_COLUMNS,
  canTransition,
  resolveTargetStatus,
} from '@/components/board/status'
import { track } from '@/lib/analytics'
import type { ApplicationFormValues } from './application-form.schema'

/** 轻提示语气：成功用中性色，失败用警示红 */
type ToastTone = 'success' | 'error'

/** 底部统计卡配置：图标 + 配色（与设计图一致） */
interface StatCardConfig {
  label: string
  icon: LucideIcon
  iconClassName: string
}

const STAT_CARDS: StatCardConfig[] = [
  { label: '共投', icon: FileText, iconClassName: 'bg-[#eef3fe] text-[#2b5cff]' },
  { label: '笔试中', icon: ClipboardPen, iconClassName: 'bg-[#f1edfd] text-[#7c5cd6]' },
  { label: '面试中', icon: Users, iconClassName: 'bg-[#fff3e6] text-[#ef8f1f]' },
  { label: 'Offer', icon: Gift, iconClassName: 'bg-[#e6f6ee] text-[#1ea35c]' },
]

/** 较上周变化（mock 静态数据，历史统计接口就绪后替换） */
const WEEKLY_DELTAS = [3, 2, 1, 1] as const

export default function BoardPage() {
  // 看板卡片列表：唯一状态源，全部变更走 reducer（乐观更新/回滚的载体）
  const [applications, dispatch] = useReducer(boardReducer, [])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  // 拖拽过程状态：activeId 用于 DragOverlay 渲染克隆；overColumnKey + overValid
  // 决定列高亮（合法=蓝、非法=红、无=不变）
  const [activeId, setActiveId] = useState<string | null>(null)
  const [overColumnKey, setOverColumnKey] = useState<string | null>(null)
  const [overValid, setOverValid] = useState(false)
  // C 落定弹跳：拖拽成功落位的卡片 id，260ms 后复位（失败回滚不播动画）
  const [justDroppedId, setJustDroppedId] = useState<string | null>(null)
  const dropTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(
    null,
  )
  // 轻提示自动消失计时器：重复触发时重置，避免多条提示互相顶掉
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // 详情抽屉：selectedId 指向当前查看的卡片（卡片列表更新时自动同步）；
  // 时间线在打开时通过适配层拉取（events 契约落地前为本地存储）
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [drawerEvents, setDrawerEvents] = useState<TimelineEvent[]>([])
  const [eventsLoading, setEventsLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // 拖拽传感器：指针（鼠标/触摸/笔）设 6px 激活距离防误触；
  // 键盘传感器支持卡片聚焦后空格提起、方向键移动、空格放下
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  )

  function showToast(message: string, tone: ToastTone = 'success') {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ message, tone })
    toastTimer.current = setTimeout(() => setToast(null), 3000)
  }

  // 初次加载：适配层拉取当前用户全部投递（当前为 mock）
  useEffect(() => {
    let cancelled = false
    fetchBoardApplications()
      .then((data) => {
        if (!cancelled) dispatch({ type: 'LOAD', applications: data })
      })
      .catch(() => {
        if (!cancelled) showToast('加载投递数据失败，请刷新重试', 'error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 建卡提交：适配层新增 → reducer 生效 → 关闭弹窗 → 埋点。
  // createApplication 失败会抛异常，弹窗保持打开并提示，不丢用户输入。
  async function handleCreate(values: ApplicationFormValues) {
    try {
      const application = await createApplication(values)
      dispatch({ type: 'ADD', application })
      setModalOpen(false)
      showToast('投递卡片已创建')
      // 埋点契约（analytics-events.md）：props 传 channel 与 status
      void track('create_application', {
        channel: values.channel,
        status: values.status,
      })
    } catch {
      showToast('创建失败，请稍后重试', 'error')
    }
  }

  // ---------- 详情抽屉编排 ----------

  // 点击卡片：打开抽屉并拉取环节时间线
  function handleSelectCard(app: { id: string; status: string; updatedAt?: string }) {
    setSelectedId(app.id)
    setEventsLoading(true)
    fetchApplicationEvents({
      id: app.id,
      status: app.status as Parameters<typeof fetchApplicationEvents>[0]['status'],
      updatedAt: app.updatedAt,
    })
      .then(setDrawerEvents)
      .catch(() => setDrawerEvents([]))
      .finally(() => setEventsLoading(false))
  }

  // 笔记保存：乐观更新（先改列表再调适配层），失败回滚并提示
  function handleSaveNotes(id: string, notes: string) {
    const previous = applications.find((app) => app.id === id)
    if (!previous) return
    dispatch({ type: 'UPDATE_NOTES', id, notes })
    saveApplicationNotes(id, notes).catch(() => {
      dispatch({ type: 'UPDATE_NOTES', id, notes: previous.notes ?? '' })
      showToast('笔记保存失败，已回滚', 'error')
    })
  }

  // 删除投递：适配层（契约 DELETE 落地前本地生效）→ 派发 DELETE → 关抽屉
  async function handleDeleteCard(id: string) {
    setDeleting(true)
    try {
      await deleteApplication(id)
      dispatch({ type: 'DELETE', id })
      setSelectedId(null)
      showToast('投递卡片已删除')
    } catch {
      showToast('删除失败，请稍后重试', 'error')
    } finally {
      setDeleting(false)
    }
  }

  // ---------- 拖拽编排（看板数据一致性） ----------

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id))
  }

  // 悬停过程实时校验落点合法性：决定列高亮（蓝=可放、红=不可放）
  function handleDragOver(event: DragOverEvent) {
    if (!event.over || !activeId) {
      setOverColumnKey(null)
      setOverValid(false)
      return
    }
    const column = BOARD_COLUMNS.find((col) => col.key === event.over!.id)
    const app = applications.find((a) => a.id === activeId)
    if (!column || !app) {
      setOverColumnKey(null)
      setOverValid(false)
      return
    }
    setOverColumnKey(column.key)
    const to = resolveTargetStatus(app.status, column)
    setOverValid(
      to !== null && to !== app.status && canTransition(app.status, to),
    )
  }

  // 松手：解析落点 → 状态机校验 → 乐观更新 + 适配层调用 → 失败回滚
  function handleDragEnd(event: DragEndEvent) {
    const overKey = event.over ? String(event.over.id) : null
    setActiveId(null)
    setOverColumnKey(null)
    setOverValid(false)

    // 未落在任何列上：放弃本次拖动
    if (!overKey) return
    const app = applications.find((a) => a.id === event.active.id)
    const column = BOARD_COLUMNS.find((col) => col.key === overKey)
    if (!app || !column) return

    const to = resolveTargetStatus(app.status, column)
    // 放回原列/原状态：静默无操作（不打扰）
    if (to === null || to === app.status) return
    // 状态机不允许的流转：明确提示，不静默放行（脏数据防线）
    if (!canTransition(app.status, to)) {
      showToast(`不允许流转到「${column.title}」`, 'error')
      return
    }

    const from = app.status
    // 乐观更新：先改本地 UI，再调适配层（拖动后服务端状态一致）
    dispatch({ type: 'MOVE', id: app.id, from, to })
    moveApplicationStatus(app.id, from, to)
      .then(() => {
        // 埋点契约（analytics-events.md）：move_status 成功上报 from/to
        void track('move_status', { from, to })
      })
      .catch(() => {
        // 失败回滚本地状态并提示（断网拖动可回滚）
        dispatch({ type: 'ROLLBACK', id: app.id, previousStatus: from })
        showToast('状态流转失败，已回滚', 'error')
      })
    // C 落定弹跳：立即播放（乐观更新已生效），重复落位时重置计时器
    setJustDroppedId(app.id)
    if (dropTimer.current) clearTimeout(dropTimer.current)
    dropTimer.current = setTimeout(() => setJustDroppedId(null), 260)
  }

  function handleDragCancel() {
    setActiveId(null)
    setOverColumnKey(null)
    setOverValid(false)
  }

  // 按列配置对当前卡片分组（列配置来自 status.ts 单一数据源）
  const columns = BOARD_COLUMNS.map((col) => ({
    ...col,
    items: applications.filter((app) => col.statuses.includes(app.status)),
  }))

  // 拖拽克隆用的卡片（DragOverlay 渲染加深阴影的副本）
  const activeApplication =
    applications.find((app) => app.id === activeId) ?? null

  // 页底统计：共投 / 笔试中 / 面试中（4 个面试态归并）/ Offer
  const stats = [
    applications.length,
    applications.filter((app) => app.status === 'written').length,
    applications.filter((app) =>
      ['interview_1', 'interview_2', 'interview_3', 'hr'].includes(app.status),
    ).length,
    applications.filter((app) => app.status === 'offer').length,
  ]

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
          <span aria-hidden="true" className="mx-1.5">
            /
          </span>
          <span className="text-[#5b6472]">投递看板</span>
        </nav>

        {/* 页头：标题 + 副标题 + 主操作 */}
        <header className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-bold leading-tight text-[#1a2030]">
              投递看板
            </h1>
            <p className="mt-1 text-[13px] text-[#8a93a8]">
              管理和跟踪你的校招投递进度
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-[#2b5cff] px-4 text-[13.5px] font-semibold text-white shadow-[0_6px_20px_-6px_rgba(43,92,255,0.55)] transition-all duration-200 hover:bg-[#1e4fe8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b5cff]/50 active:scale-[0.98]"
          >
            <Plus size={15} aria-hidden="true" />
            新建卡片
          </button>
        </header>

        {/* 加载态：骨架占位，避免内容闪跳 */}
        {loading ? (
          <div className="flex min-h-48 items-center justify-center text-[#8a93a8]">
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
            <span className="ml-2 text-sm">正在加载投递数据…</span>
          </div>
        ) : (
          /* 列容器：窄屏单列纵向堆叠，桌面 2/3 列、超宽 6 列。
             拖拽上下文包裹整个网格：卡片跨列流转在此编排；
             DragOverlay 渲染拖动中卡片的克隆（加深阴影提示可落位） */
          <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
              {columns.map((col) => {
                // 仅拖动中卡片悬停的列需要高亮；合法/非法由状态机判定
                const dropHighlight: DropHighlight =
                  activeId === null
                    ? 'none'
                    : overColumnKey === col.key
                      ? overValid
                        ? 'valid'
                        : 'invalid'
                      : 'none'
                return (
                  <BoardColumn
                    key={col.key}
                    column={col}
                    applications={col.items}
                    dropHighlight={dropHighlight}
                    droppingId={justDroppedId}
                    onSelectCard={handleSelectCard}
                  />
                )
              })}
            </div>

            {/* 拖拽克隆：跟随指针，C 摇摆动画（keyframes 内含微倾/微放大）
                + 加深阴影提示可落位（reduced-motion 下自动静止） */}
            <DragOverlay dropAnimation={null}>
              {activeApplication && (
                <CardFace
                  application={activeApplication}
                  className="board-wobble shadow-[0_24px_48px_-12px_rgba(16,24,40,0.4)] ring-2 ring-[#2b5cff]/30"
                />
              )}
            </DragOverlay>
          </DndContext>
        )}

        {/* 底部统计：共投 / 笔试中 / 面试中 / Offer */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {STAT_CARDS.map((stat, index) => (
            <div
              key={stat.label}
              className="flex items-center gap-3.5 rounded-xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.06)]"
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
                  {stats[index]}
                </p>
                <p className="text-[11px] text-[#1ea35c]">
                  较上周 +{WEEKLY_DELTAS[index]}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 新建卡片弹窗 */}
      <CreateApplicationModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        onSubmit={handleCreate}
      />

      {/* 卡片详情抽屉：完整字段 + 笔记编辑 + 环节时间线 + 删除二次确认 */}
      <ApplicationDrawer
        application={
          applications.find((app) => app.id === selectedId) ?? null
        }
        onOpenChange={(open) => {
          if (!open) setSelectedId(null)
        }}
        onSaveNotes={handleSaveNotes}
        onDelete={handleDeleteCard}
        events={drawerEvents}
        eventsLoading={eventsLoading}
        deleting={deleting}
      />

      {/* 轻提示：底部居中白色胶囊，读屏可感知 */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full border border-[#eef0f4] bg-white px-4 py-2 text-[13px] shadow-[0_8px_32px_-8px_rgba(16,24,40,0.25)]"
        >
          <span
            className={toast.tone === 'error' ? 'text-[#e5484d]' : 'text-[#1f2533]'}
          >
            {toast.message}
          </span>
        </div>
      )}
    </AppShell>
  )
}

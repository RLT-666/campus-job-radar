// ============================================================
// 看板视觉映射（浅色主题视觉层单一数据源）
// ============================================================
// 包含三块内容，均只做视觉映射、不做业务判断：
//   1. COLUMN_THEMES：六列的主题色（背景/标题/徽标），让不同投递状态
//      一眼可辨（解决「列背景不明显」问题）；
//   2. STATUS_TAGS：投递状态 → 卡片底部轮次标签配色；
//   3. 企业 logo：icon.horse 按域名取真实企业图标，加载失败由卡片组件
//      回退为首字色块（resolveAvatarColor）。
// 状态语义与流转规则一律以 status.ts 为准。
// ============================================================

import type { ApplicationStatus } from './status'

/** 列（按列 key）→ 主题色：列背景、列头标题、数量徽标、拖拽悬停光晕色 */
export const COLUMN_THEMES: Record<
  string,
  { bg: string; title: string; badge: string; glow: string }
> = {
  wishlist: { bg: 'bg-[#e2e8f0]', title: 'text-[#475569]', badge: 'bg-white text-[#475569]', glow: 'rgba(71,85,105,0.35)' },
  applied: { bg: 'bg-[#d8e4fe]', title: 'text-[#1d4ed8]', badge: 'bg-white text-[#2b5cff]', glow: 'rgba(43,92,255,0.4)' },
  written: { bg: 'bg-[#e6dcfa]', title: 'text-[#6d4fc4]', badge: 'bg-white text-[#7c5cd6]', glow: 'rgba(124,92,214,0.4)' },
  interview: { bg: 'bg-[#ffe9d1]', title: 'text-[#d97706]', badge: 'bg-white text-[#ef8f1f]', glow: 'rgba(239,143,31,0.45)' },
  offer: { bg: 'bg-[#d4efdf]', title: 'text-[#15803d]', badge: 'bg-white text-[#1ea35c]', glow: 'rgba(26,163,92,0.4)' },
  rejected: { bg: 'bg-[#fbdcdc]', title: 'text-[#d92d20]', badge: 'bg-white text-[#e5484d]', glow: 'rgba(229,72,77,0.4)' },
}

/**
 * 投递状态 → 卡片 hover 彩色光晕阴影（B 方案：卡片透出所属列主题色柔光）。
 * 值为完整的 hover:shadow 类（近处柔光用主题色、远处环境影保持中性）。
 */
export const STATUS_GLOW: Record<ApplicationStatus, string> = {
  wishlist: 'hover:shadow-[0_16px_36px_-10px_rgba(71,85,105,0.4),0_6px_16px_-6px_rgba(16,24,40,0.12)]',
  applied: 'hover:shadow-[0_16px_36px_-10px_rgba(43,92,255,0.45),0_6px_16px_-6px_rgba(16,24,40,0.12)]',
  written: 'hover:shadow-[0_16px_36px_-10px_rgba(124,92,214,0.45),0_6px_16px_-6px_rgba(16,24,40,0.12)]',
  interview_1: 'hover:shadow-[0_16px_36px_-10px_rgba(239,143,31,0.5),0_6px_16px_-6px_rgba(16,24,40,0.12)]',
  interview_2: 'hover:shadow-[0_16px_36px_-10px_rgba(239,143,31,0.5),0_6px_16px_-6px_rgba(16,24,40,0.12)]',
  interview_3: 'hover:shadow-[0_16px_36px_-10px_rgba(239,143,31,0.5),0_6px_16px_-6px_rgba(16,24,40,0.12)]',
  hr: 'hover:shadow-[0_16px_36px_-10px_rgba(239,143,31,0.5),0_6px_16px_-6px_rgba(16,24,40,0.12)]',
  offer: 'hover:shadow-[0_16px_36px_-10px_rgba(26,163,92,0.45),0_6px_16px_-6px_rgba(16,24,40,0.12)]',
  rejected: 'hover:shadow-[0_16px_36px_-10px_rgba(229,72,77,0.4),0_6px_16px_-6px_rgba(16,24,40,0.12)]',
}

/** 投递状态 → 卡片底部轮次标签（文案 + 浅色底配色） */export const STATUS_TAGS: Record<
  ApplicationStatus,
  { label: string; className: string }
> = {
  wishlist: { label: '待投递', className: 'bg-white text-[#5b6472] ring-1 ring-[#e3e7ef]' },
  applied: { label: '已投递', className: 'bg-[#eef3fe] text-[#3b6cff]' },
  written: { label: '笔试', className: 'bg-[#f1edfd] text-[#7c5cd6]' },
  interview_1: { label: '一面', className: 'bg-[#fff3e6] text-[#ef8f1f]' },
  interview_2: { label: '二面', className: 'bg-[#fff3e6] text-[#ef8f1f]' },
  interview_3: { label: '三面', className: 'bg-[#fff3e6] text-[#ef8f1f]' },
  hr: { label: 'HR 面', className: 'bg-[#fff3e6] text-[#ef8f1f]' },
  offer: { label: 'Offer', className: 'bg-[#e6f6ee] text-[#1ea35c]' },
  rejected: { label: '未通过', className: 'bg-[#fdecec] text-[#e5484d]' },
}

/**
 * 投递状态 → 强调色（hex）：详情抽屉的状态光带与状态徽章用。
 * 与 COLUMN_THEMES 同色系，浅色主题下取饱和度更高的主色。
 */
export const STATUS_ACCENTS: Record<ApplicationStatus, string> = {
  wishlist: '#64748b',
  applied: '#2b5cff',
  written: '#7c5cd6',
  interview_1: '#ef8f1f',
  interview_2: '#ef8f1f',
  interview_3: '#ef8f1f',
  hr: '#ef8f1f',
  offer: '#1ea35c',
  rejected: '#e5484d',
}

/**
 * 企业域名 → 真实企业图标 URL（icon.horse 公共 favicon 服务）。
 * 数据契约：爬虫落库后若行内带 logo_url 直接优先使用；
 * 仅带 company_domain 时用本函数拼装；两者都无则由卡片回退首字色块。
 */
export function companyLogoUrl(domain: string): string {
  return `https://icon.horse/icon/${domain}`
}

/** 新建卡片无 logo 时，按公司名哈希取色的兜底头像色板 */
export const AVATAR_FALLBACK_COLORS = [
  '#3b6cff',
  '#ff6a00',
  '#1ea35c',
  '#7c5cd6',
  '#e5484d',
  '#0ea5e9',
] as const

/** 公司名 → 首字色块背景色：优先用数据里的品牌色，否则哈希取兜底色 */
export function resolveAvatarColor(company: string, logoColor?: string): string {
  if (logoColor) return logoColor
  const sum = [...company].reduce((acc, ch) => acc + ch.codePointAt(0)!, 0)
  return AVATAR_FALLBACK_COLORS[sum % AVATAR_FALLBACK_COLORS.length]
}

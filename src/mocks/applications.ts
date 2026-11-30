// ========== 看板页临时 mock 数据 ==========
// 用途：A 的投递契约对齐前驱动看板渲染；契约落地后删除本文件，
//       改为调用 GET /api/applications（见 components/board/board-api.ts）。
//
// 状态枚举类型已收敛到 components/board/status.ts（看板模块单一数据源），
// 此处仅重导出以兼容既有 import；新代码请直接引用 status.ts。
import type { ApplicationStatus } from '@/components/board/status'
import { companyLogoUrl } from '@/components/board/status-visual'

export type { ApplicationStatus }

// ========== 单条投递记录的前端类型 ==========
// 字段与《落地方案》图 2 的 applications 表对齐（含 salary_range/deadline/source_url）；
// 接口就绪后由 A 的后端契约类型替换。
export interface Application {
  id: string;                 // 投递记录唯一标识
  company: string;            // 公司名称
  position: string;            // 岗位名称
  channel: string;             // 投递渠道：官网 / 内推 / 宣讲会 / 其他
  salaryRange?: string;       // 薪资范围（可选）
  status: ApplicationStatus;  // 当前投递状态（9 态，见 status.ts）
  sourceUrl?: string;         // 岗位原文链接（合规要求保留）
  deadline?: string;          // 网申截止时间
  notes?: string;             // 个人备注
  updatedAt?: string;         // 最近动态日期（卡片展示用，yyyy-mm-dd）
  logoUrl?: string;           // 企业 logo 图标 URL（真实企业标志；爬虫落库后由 logo_url/company_domain 映射）
  logoColor?: string;         // 无 logo 时的首字色块品牌色（可选）
}

// ========== 看板页用的临时 mock 数据 ==========
// 按 UI 设计图分布：意向 6 / 已投递 5 / 笔试测评 4 / 面试中 6（4 个面试态归并）/ Offer 3 / 未通过 2
export const mockApplications: Application[] = [
  // ---------- 意向 ----------
  {
    id: 'app-001',
    company: '字节跳动',
    position: '前端开发工程师',
    channel: '官网',
    status: 'wishlist',
    deadline: '2026-12-05 18:00',
    updatedAt: '2026-11-25',
    logoColor: '#3b6cff',
    sourceUrl: 'https://jobs.bytedance.com/campus',
  },
  {
    id: 'app-002',
    company: '阿里巴巴',
    position: '产品经理',
    channel: '内推',
    status: 'wishlist',
    deadline: '2026-12-10 18:00',
    updatedAt: '2026-11-24',
    logoColor: '#ff6a00',
  },
  {
    id: 'app-003',
    company: '腾讯',
    position: '后端开发工程师',
    channel: '官网',
    status: 'wishlist',
    deadline: '2026-12-08 18:00',
    updatedAt: '2026-11-22',
    logoColor: '#0052d9',
  },
  {
    id: 'app-004',
    company: '小米',
    position: '软件测试工程师',
    channel: '宣讲会',
    status: 'wishlist',
    updatedAt: '2026-11-21',
    logoColor: '#ff6900',
  },
  {
    id: 'app-005',
    company: '快手',
    position: '客户端开发工程师',
    channel: '官网',
    status: 'wishlist',
    updatedAt: '2026-11-20',
    logoColor: '#ff4e00',
  },
  {
    id: 'app-006',
    company: '哔哩哔哩',
    position: '后端开发工程师',
    channel: '内推',
    status: 'wishlist',
    updatedAt: '2026-11-19',
    logoColor: '#fb7299',
  },

  // ---------- 已投递 ----------
  {
    id: 'app-101',
    company: '美团',
    position: '数据分析',
    channel: '官网',
    status: 'applied',
    notes: '简历已投，等待筛选结果',
    updatedAt: '2026-11-23',
    logoColor: '#f5a300',
  },
  {
    id: 'app-102',
    company: '京东',
    position: '测试开发',
    channel: '宣讲会',
    status: 'applied',
    updatedAt: '2026-11-21',
    logoColor: '#e1251b',
  },
  {
    id: 'app-103',
    company: '网易',
    position: '前端开发',
    channel: '官网',
    status: 'applied',
    updatedAt: '2026-11-20',
    logoColor: '#d43c33',
  },
  {
    id: 'app-104',
    company: '百度',
    position: '机器学习工程师',
    channel: '内推',
    status: 'applied',
    updatedAt: '2026-11-18',
    logoColor: '#2932e1',
  },
  {
    id: 'app-105',
    company: '蔚来',
    position: '软件开发',
    channel: '官网',
    status: 'applied',
    updatedAt: '2026-11-16',
    logoColor: '#00bebe',
  },

  // ---------- 笔试 / 测评 ----------
  {
    id: 'app-201',
    company: '华为',
    position: '软件开发工程师',
    channel: '官网',
    status: 'written',
    notes: '笔试安排在周六上午',
    updatedAt: '2026-11-26',
    logoColor: '#cf0a2c',
  },
  {
    id: 'app-202',
    company: '携程',
    position: '数据挖掘工程师',
    channel: '官网',
    status: 'written',
    updatedAt: '2026-11-25',
    logoColor: '#2b6cff',
  },
  {
    id: 'app-203',
    company: '拼多多',
    position: '算法工程师',
    channel: '内推',
    status: 'written',
    updatedAt: '2026-11-23',
    logoColor: '#e02e24',
  },
  {
    id: 'app-204',
    company: '米哈游',
    position: '游戏客户端开发',
    channel: '官网',
    status: 'written',
    updatedAt: '2026-11-21',
    logoColor: '#4a90e2',
  },

  // ---------- 面试中（一面 / 二面 / 三面 / HR 面 4 态归并展示） ----------
  {
    id: 'app-301',
    company: '腾讯',
    position: '后端开发工程师',
    channel: '官网',
    status: 'interview_1',
    notes: '一面安排在周三下午',
    updatedAt: '2026-11-27',
    logoColor: '#0052d9',
  },
  {
    id: 'app-302',
    company: '百度',
    position: '产品经理',
    channel: '官网',
    status: 'interview_2',
    updatedAt: '2026-11-26',
    logoColor: '#2932e1',
  },
  {
    id: 'app-303',
    company: '滴滴出行',
    position: '前端开发工程师',
    channel: '内推',
    status: 'interview_1',
    updatedAt: '2026-11-25',
    logoColor: '#ff7a00',
  },
  {
    id: 'app-304',
    company: '理想汽车',
    position: 'Java 开发工程师',
    channel: '官网',
    status: 'interview_3',
    updatedAt: '2026-11-24',
    logoColor: '#16a34a',
  },
  {
    id: 'app-305',
    company: '网易',
    position: '测试开发工程师',
    channel: '宣讲会',
    status: 'hr',
    updatedAt: '2026-11-23',
    logoColor: '#d43c33',
  },
  {
    id: 'app-306',
    company: '京东',
    position: '产品经理',
    channel: '官网',
    status: 'interview_1',
    updatedAt: '2026-11-22',
    logoColor: '#e1251b',
  },

  // ---------- Offer ----------
  {
    id: 'app-401',
    company: '某某银行',
    position: '管培生',
    channel: '官网',
    status: 'offer',
    notes: '薪拨待谈，考虑中',
    updatedAt: '2026-11-26',
    logoColor: '#1ea35c',
  },
  {
    id: 'app-402',
    company: '招商银行',
    position: '金融科技工程师',
    channel: '宣讲会',
    status: 'offer',
    updatedAt: '2026-11-24',
    logoColor: '#c8000a',
  },
  {
    id: 'app-403',
    company: '中信银行',
    position: '信息技术岗',
    channel: '官网',
    status: 'offer',
    updatedAt: '2026-11-21',
    logoColor: '#d0021b',
  },

  // ---------- 未通过 ----------
  {
    id: 'app-501',
    company: '新浪',
    position: '前端开发',
    channel: '官网',
    status: 'rejected',
    notes: '简历筛选未通过，可考虑其他岗位',
    updatedAt: '2026-11-18',
    logoColor: '#e6162d',
  },
  {
    id: 'app-502',
    company: '搜狐',
    position: '产品运营',
    channel: '官网',
    status: 'rejected',
    updatedAt: '2026-11-15',
    logoColor: '#6b7280',
  },
]

// ========== 公司域名映射（icon.horse 取真实企业图标用） ==========
// 某某银行为设计图占位公司，无真实域名 → 卡片回退首字色块
const COMPANY_DOMAINS: Record<string, string> = {
  字节跳动: 'bytedance.com',
  阿里巴巴: 'alibaba.com',
  腾讯: 'tencent.com',
  小米: 'mi.com',
  快手: 'kuaishou.com',
  哔哩哔哩: 'bilibili.com',
  美团: 'meituan.com',
  京东: 'jd.com',
  网易: '163.com',
  百度: 'baidu.com',
  蔚来: 'nio.com',
  华为: 'huawei.com',
  携程: 'trip.com',
  拼多多: 'pinduoduo.com',
  米哈游: 'mihoyo.com',
  滴滴出行: 'didiglobal.com',
  理想汽车: 'lixiang.com',
  招商银行: 'cmbchina.com',
  中信银行: 'citicbank.com',
  新浪: 'sina.com.cn',
  搜狐: 'sohu.com',
}

function logoFor(company: string): string | undefined {
  const domain = COMPANY_DOMAINS[company]
  return domain ? companyLogoUrl(domain) : undefined
}

/** 为 mock 卡片批量注入真实企业 logo（演示数据） */
for (const app of mockApplications) {
  app.logoUrl = logoFor(app.company)
}


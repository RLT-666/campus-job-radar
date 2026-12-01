// ============================================================
// 注册/登录表单校验（唯一口径，登录页与单元测试共用）
// ============================================================
// 注册卡顿与本文件无关；抽出纯函数便于 vitest 覆盖
// （字段校验不依赖 Supabase，可离线验证完整规则集）。
// ============================================================

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 大陆手机号：11 位，1 开头第二位 3-9 */
export const PHONE_RE = /^1[3-9]\d{9}$/

/** 密码强度校验：≥8 位且同时包含字母与数字；返回 null 即通过 */
export function passwordIssue(password: string): string | null {
  if (password.length < 8) return '密码强度不足：至少 8 位。'
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return '密码强度不足：需同时包含字母和数字。'
  }
  return null
}

export interface RegisterInput {
  username: string
  phone: string
  email: string
  password: string
  confirmPassword: string
}

/**
 * 注册表单整体校验：按字段顺序返回第一个错误文案，全部通过返回 null。
 * 与服务端（Supabase GoTrue）校验互补：此处拦截格式问题，服务端兜底唯一性/强度。
 */
export function validateRegisterInput(input: RegisterInput): string | null {
  const name = input.username.trim()
  const phone = input.phone.trim()
  const email = input.email.trim()

  if (name.length < 2 || name.length > 20) return '用户名需为 2-20 个字符。'
  if (!PHONE_RE.test(phone)) {
    return '手机号格式不对：请填写 11 位大陆手机号，例如 138 0013 8000。'
  }
  if (!EMAIL_RE.test(email)) {
    return '邮箱格式不对：请填写完整的邮箱地址，例如 name@example.com。'
  }
  const strength = passwordIssue(input.password)
  if (strength) return strength
  if (input.confirmPassword !== input.password) {
    return '两次输入的密码不一致，请重新确认。'
  }
  return null
}

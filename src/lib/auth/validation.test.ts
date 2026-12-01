// 注册/登录表单校验单元测试（vitest）
// 覆盖：手机号格式、密码强度、确认密码一致性、用户名长度、邮箱格式、全通过用例
import { describe, expect, it } from 'vitest'

import {
  PHONE_RE,
  passwordIssue,
  validateRegisterInput,
} from './validation'

const VALID_INPUT = {
  username: '张同学',
  phone: '13800138000',
  email: 'zhang@example.com',
  password: 'Passw0rd123',
  confirmPassword: 'Passw0rd123',
}

describe('passwordIssue（密码强度）', () => {
  it('少于 8 位判为强度不足', () => {
    expect(passwordIssue('Ab1')).toContain('至少 8 位')
  })

  it('缺字母判为强度不足', () => {
    expect(passwordIssue('12345678')).toContain('字母和数字')
  })

  it('缺数字判为强度不足', () => {
    expect(passwordIssue('abcdefgh')).toContain('字母和数字')
  })

  it('字母+数字组合通过', () => {
    expect(passwordIssue('abc12345')).toBeNull()
  })
})

describe('PHONE_RE（手机号格式）', () => {
  it.each(['13800138000', '19912345678', '17012345678'])('合法手机号 %s 通过', (phone) => {
    expect(PHONE_RE.test(phone)).toBe(true)
  })

  it.each(['12800138000', '1380013800', '23800138000', '138001380001', '1380013800a'])(
    '非法手机号 %s 不通过',
    (phone) => {
      expect(PHONE_RE.test(phone)).toBe(false)
    },
  )
})

describe('validateRegisterInput（注册整体校验）', () => {
  it('合法输入返回 null', () => {
    expect(validateRegisterInput(VALID_INPUT)).toBeNull()
  })

  it('用户名过短被拦截', () => {
    expect(validateRegisterInput({ ...VALID_INPUT, username: '张' })).toContain('用户名')
  })

  it('用户名超长被拦截', () => {
    expect(
      validateRegisterInput({ ...VALID_INPUT, username: 'a'.repeat(21) }),
    ).toContain('用户名')
  })

  it('手机号格式错误被拦截', () => {
    expect(validateRegisterInput({ ...VALID_INPUT, phone: '12800138000' })).toContain('手机号')
  })

  it('邮箱格式错误被拦截', () => {
    expect(validateRegisterInput({ ...VALID_INPUT, email: 'not-an-email' })).toContain('邮箱')
  })

  it('弱密码被拦截', () => {
    expect(validateRegisterInput({ ...VALID_INPUT, password: '1234' })).toContain('密码')
  })

  it('两次密码不一致被拦截', () => {
    expect(
      validateRegisterInput({ ...VALID_INPUT, confirmPassword: 'Different1' }),
    ).toContain('不一致')
  })

  it('输入首尾空格不影响校验（trim 后判定）', () => {
    expect(
      validateRegisterInput({
        ...VALID_INPUT,
        username: ' 张同学 ',
        phone: ' 13800138000 ',
        email: ' zhang@example.com ',
      }),
    ).toBeNull()
  })
})

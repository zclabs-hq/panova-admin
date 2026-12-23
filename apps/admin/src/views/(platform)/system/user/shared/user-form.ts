import type {
  PlatformUserCreateParams,
  SysUserRow,
  UserUpdateParams,
} from '@panova/framework/service/api'
import { COMMON_STATUS, USER_GENDER } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { pick } from 'es-toolkit'
import { z } from 'zod'

/** 平台用户创建和编辑共用的表单字段结构 */
export const platformUserFormSchema = z.object({
  account: z.string(),
  nickname: z.string(),
  realName: z.string(),
  email: z.string(),
  phone: z.string(),
  gender: z.enum(USER_GENDER),
  status: commonStatusField,
  roleIds: z.array(z.string()),
})

/** 平台用户表单值 */
export type PlatformUserFormValues = z.infer<typeof platformUserFormSchema>

/** 新建用户的初始表单值 */
const defaultPlatformUserForm: PlatformUserFormValues = {
  account: '',
  nickname: '',
  realName: '',
  email: '',
  phone: '',
  gender: USER_GENDER.UNKNOWN,
  status: COMMON_STATUS.ENABLED,
  roleIds: [],
}

/**
 * 创建平台用户表单默认值
 *
 * @returns 空白的平台用户表单值，roleIds 每次都是新数组
 */
export function createDefaultPlatformUserForm(): PlatformUserFormValues {
  return {
    ...defaultPlatformUserForm,
    roleIds: [],
  }
}

/**
 * 编辑平台用户资料时只回显可修改的基础字段
 *
 * @param row 待编辑的用户行
 * @returns 回显用的表单值，角色由专用流程维护、这里恒为空
 */
export function pickPlatformUserForm(row: SysUserRow): PlatformUserFormValues {
  return {
    ...defaultPlatformUserForm,
    ...pick(row, [
      'account',
      'nickname',
      'realName',
      'email',
      'phone',
      'gender',
      'status',
    ]),
    roleIds: [],
  }
}

/**
 * 构造创建参数；密码值由调用方按登录规则提前处理
 *
 * @param value 新建表单当前值
 * @param hashedPassword 已做过摘要的密码，明文不进请求体
 * @returns 平台用户创建接口的请求参数
 */
export function buildPlatformUserCreateParams(
  value: PlatformUserFormValues,
  hashedPassword: string,
): PlatformUserCreateParams {
  return {
    account: value.account,
    password: hashedPassword,
    nickname: value.nickname,
    realName: value.realName,
    email: value.email,
    phone: value.phone,
    avatar: '',
    gender: value.gender,
    status: value.status,
    roleIds: [...value.roleIds],
  }
}

/**
 * 构造资料更新参数，账号与角色均由各自专用流程维护，这里不传
 *
 * @param row 编辑前的用户行，用于携带乐观锁版本号
 * @param value 编辑表单当前值
 * @returns 用户资料更新接口的请求参数
 */
export function buildPlatformUserUpdateParams(
  row: SysUserRow,
  value: PlatformUserFormValues,
): UserUpdateParams {
  return {
    ...withVersion(row),
    nickname: value.nickname,
    realName: value.realName,
    email: value.email,
    phone: value.phone,
    gender: value.gender,
    status: value.status,
  }
}

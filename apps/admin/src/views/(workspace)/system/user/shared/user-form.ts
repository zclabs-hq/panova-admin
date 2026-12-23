import type {
  SysUserRow,
  UserCreateParams,
  UserUpdateParams,
} from '@panova/framework/service/api'
import { COMMON_STATUS, USER_GENDER } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { pick } from 'es-toolkit'
import { z } from 'zod'

/** 用户基础资料的表单字段结构 */
export const userFormSchema = z.object({
  account: z.string(),
  nickname: z.string().optional(),
  realName: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  avatar: z.string().optional(),
  gender: z.enum(USER_GENDER).optional(),
  // 新增流程预填组织、部门、岗位；编辑时在归属配置页签单独维护
  orgId: z.string().optional(),
  deptId: z.string().optional(),
  positionId: z.string().optional(),
  status: commonStatusField,
})

/** 用户基础信息表单字段，密码由新增表单单独维护 */
export type UserFormValues = z.infer<typeof userFormSchema>

/** 新建用户的初始表单值 */
const defaultUserForm: UserFormValues = {
  account: '',
  nickname: '',
  realName: '',
  email: '',
  phone: '',
  avatar: '',
  gender: USER_GENDER.UNKNOWN,
  orgId: '',
  deptId: '',
  positionId: '',
  status: COMMON_STATUS.ENABLED,
}

/**
 * 创建新增用户表单默认值
 *
 * @param orgId 预填的归属组织 id，取左侧当前选中组织
 * @returns 预填组织后的表单默认值
 */
export function createDefaultUserForm(orgId?: Nullable<string>): UserFormValues {
  return {
    ...defaultUserForm,
    orgId: orgId ?? '',
  }
}

/**
 * 编辑回显：映射列表行基础字段；归属 org/dept/position 在归属配置页签单独维护
 *
 * @param row 当前编辑的用户行
 * @returns 可直接回显到基础信息表单的字段值
 */
export function pickUserForm(row: SysUserRow): UserFormValues {
  return {
    ...defaultUserForm,
    ...pick(row, [
      'account',
      'nickname',
      'realName',
      'email',
      'phone',
      'avatar',
      'gender',
      'status',
    ]),
  }
}

/**
 * 生成接口需要的选填字段默认值
 *
 * @param value 表单提交值
 * @returns 整理好的选填字段；没有填写的字段会补为空字符串
 */
function optionalUserFields(value: UserFormValues) {
  return {
    nickname: value.nickname ?? '',
    realName: value.realName ?? '',
    email: value.email ?? '',
    phone: value.phone ?? '',
    avatar: value.avatar ?? '',
    orgId: value.orgId ?? '',
    deptId: value.deptId ?? '',
    positionId: value.positionId ?? '',
  }
}

/**
 * 生成新增用户接口参数
 *
 * @param value 基础信息表单提交值
 * @param password 初始密码，来自基础信息表单外的单独输入框
 * @returns 新增用户接口入参
 */
export function buildUserCreateParams(value: UserFormValues, password: string): UserCreateParams {
  return {
    account: value.account,
    password,
    gender: value.gender,
    status: value.status,
    ...optionalUserFields(value),
  }
}

/**
 * 生成编辑用户接口参数；账号与密码保持原值，不随表单提交
 *
 * @param row 编辑前的用户行，提供 id 与乐观锁 version
 * @param value 基础信息表单提交值
 * @returns 编辑用户接口入参，含 id 与 version
 */
export function buildUserUpdateParams(row: SysUserRow, value: UserFormValues): UserUpdateParams {
  return {
    ...withVersion(row),
    gender: value.gender,
    status: value.status,
    ...optionalUserFields(value),
  }
}

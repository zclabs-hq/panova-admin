import type { RoleCreateParams, RoleUpdateParams, SysRoleResult } from '@panova/framework/service/api'
import { COMMON_STATUS } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { getKeys } from '@panova/utils/object'
import { pick } from 'es-toolkit'
import { z } from 'zod'

/** 角色新增和编辑表单的字段结构 */
export const roleFormSchema = z.object({
  name: z.string(),
  code: z.string(),
  description: z.string(),
  sort: z.number(),
  status: commonStatusField,
})

/** 角色表单字段类型 */
export type RoleFormValues = z.infer<typeof roleFormSchema>

/** 角色表单的默认值 */
const defaultRoleForm: RoleFormValues = {
  name: '',
  code: '',
  description: '',
  sort: 0,
  status: COMMON_STATUS.ENABLED,
}

/** 编辑回显允许读取的角色字段 */
const roleFormKeys = getKeys(defaultRoleForm)

/**
 * 创建新增角色表单默认值
 *
 * @returns 全部字段为初始值的表单对象
 */
export function createDefaultRoleForm(): RoleFormValues {
  return { ...defaultRoleForm }
}

/**
 * 编辑回显：从行数据映射表单字段，缺失项写入默认值
 *
 * @param row 当前编辑的角色行
 * @returns 可直接回显到表单的字段值
 */
export function pickRoleForm(row: SysRoleResult): RoleFormValues {
  return {
    ...defaultRoleForm,
    ...pick(row, roleFormKeys),
  }
}

/**
 * 生成新增角色接口参数；描述为空时不提交该字段
 *
 * @param value 表单提交值
 * @returns 新增角色接口入参
 */
export function buildRoleCreateParams(value: RoleFormValues): RoleCreateParams {
  return {
    name: value.name,
    code: value.code,
    sort: value.sort,
    status: value.status,
    ...(value.description
      ? { description: value.description }
      : {}),
  }
}

/**
 * 生成编辑角色接口参数
 *
 * @param row 编辑前的角色行，提供 id 与乐观锁 version
 * @param value 表单提交值
 * @returns 编辑角色接口入参，含 id 与 version
 */
export function buildRoleUpdateParams(row: SysRoleResult, value: RoleFormValues): RoleUpdateParams {
  return {
    ...buildRoleCreateParams(value),
    ...withVersion(row),
  }
}

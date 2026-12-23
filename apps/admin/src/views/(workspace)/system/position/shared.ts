import type { PositionCreateParams, PositionUpdateParams, SysPositionResult } from '@panova/framework/service/api'
import { COMMON_STATUS } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { getKeys } from '@panova/utils/object'
import { pick } from 'es-toolkit'
import { z } from 'zod'

/** 岗位创建和编辑共用的表单字段结构 */
export const positionFormSchema = z.object({
  name: z.string(),
  code: z.string(),
  abbr: z.string(),
  description: z.string(),
  sort: z.number(),
  status: commonStatusField,
})

/** 岗位表单字段类型 */
export type PositionFormValues = z.infer<typeof positionFormSchema>

/** 新建岗位的初始表单值 */
const defaultPositionForm: PositionFormValues = {
  name: '',
  code: '',
  abbr: '',
  description: '',
  sort: 0,
  status: COMMON_STATUS.ENABLED,
}

/** 岗位表单可写字段键集合 */
const positionFormKeys = getKeys(defaultPositionForm)

/**
 * 创建新增岗位表单默认值
 *
 * @returns 全部字段为初始值的表单对象
 */
export function createDefaultPositionForm(): PositionFormValues {
  return { ...defaultPositionForm }
}

/**
 * 编辑回显：从行数据映射表单字段，缺失项写入默认值
 *
 * @param row 当前编辑的岗位行
 * @returns 可直接回显到表单的字段值
 */
export function pickPositionForm(row: SysPositionResult): PositionFormValues {
  return {
    ...defaultPositionForm,
    ...pick(row, positionFormKeys),
  }
}

/**
 * 生成新增岗位接口参数；abbr / description 为空时不提交这两个字段
 *
 * @param value 表单提交值
 * @returns 新增岗位接口入参
 */
export function buildPositionCreateParams(value: PositionFormValues): PositionCreateParams {
  return {
    name: value.name,
    code: value.code,
    sort: value.sort,
    status: value.status,
    ...(value.abbr
      ? { abbr: value.abbr }
      : {}),
    ...(value.description
      ? { description: value.description }
      : {}),
  }
}

/**
 * 生成编辑岗位接口参数
 *
 * @param row 编辑前的岗位行，提供 id 与乐观锁 version
 * @param value 表单提交值
 * @returns 编辑岗位接口入参，含 id 与 version
 */
export function buildPositionUpdateParams(
  row: SysPositionResult,
  value: PositionFormValues,
): PositionUpdateParams {
  return {
    ...buildPositionCreateParams(value),
    ...withVersion(row),
  }
}

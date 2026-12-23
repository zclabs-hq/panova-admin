import type { SysDictCreateParams, SysDictResult, SysDictUpdateParams } from '@panova/framework/service/api'
import { COMMON_STATUS } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { getKeys } from '@panova/utils/object'
import { pick } from 'es-toolkit'
import { z } from 'zod'

/** 字典类型表单字段及基础校验结构 */
export const dictFormSchema = z.object({
  name: z.string(),
  code: z.string(),
  description: z.string(),
  sort: z.number().nullable(),
  status: commonStatusField,
  builtin: z.literal([COMMON_STATUS.DISABLED, COMMON_STATUS.ENABLED]),
})

/** 字典表单字段类型 */
export type DictFormValues = z.infer<typeof dictFormSchema>

/** 新建字典类型的初始值；排序留空时由后端接在同类字典之后 */
const defaultDictForm: DictFormValues = {
  name: '',
  code: '',
  description: '',
  sort: null,
  status: COMMON_STATUS.ENABLED,
  builtin: COMMON_STATUS.DISABLED,
}

/** 字典类型表单可写字段键集合 */
const dictFormKeys = getKeys(defaultDictForm)

/**
 * 新增字典的空表单
 *
 * @returns 全部字段为初始值的表单对象
 */
export function createDefaultDictForm(): DictFormValues {
  return { ...defaultDictForm }
}

/**
 * 编辑回显：从行数据映射表单字段，缺失项写入默认值
 *
 * @param row 当前编辑的字典行
 * @returns 可直接回显到表单的字段值
 */
export function pickDictForm(row: SysDictResult): DictFormValues {
  return {
    ...defaultDictForm,
    ...pick(row, dictFormKeys),
  }
}

/**
 * 生成新增字典接口参数；描述为空时不提交该字段
 *
 * @param value 表单提交值
 * @returns 新增字典接口入参
 */
export function buildDictCreateParams(value: DictFormValues): SysDictCreateParams {
  return {
    name: value.name,
    code: value.code,
    ...(value.sort === null
      ? {}
      : { sort: value.sort }),
    status: value.status,
    builtin: value.builtin,
    ...(value.description
      ? { description: value.description }
      : {}),
  }
}

/**
 * 生成编辑字典接口参数；code 不允许改，编辑时不提交该字段
 *
 * @param row 编辑前的字典行，提供 id 与乐观锁 version
 * @param value 表单提交值
 * @returns 编辑字典接口入参，含 id 与 version
 */
export function buildDictUpdateParams(row: SysDictResult, value: DictFormValues): SysDictUpdateParams {
  return {
    ...withVersion(row),
    name: value.name,
    ...(value.sort === null
      ? {}
      : { sort: value.sort }),
    status: value.status,
    builtin: value.builtin,
    ...(value.description
      ? { description: value.description }
      : {}),
  }
}

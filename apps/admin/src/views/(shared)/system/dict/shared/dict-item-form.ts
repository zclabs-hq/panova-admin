import type { DictExtraEntry } from '@panova/framework/lib/dict'
import type {
  SysDictEntryResult,
  SysDictItemCreateParams,
  SysDictItemUpdateParams,
} from '@panova/framework/service/api'
import { COMMON_STATUS } from '@panova/framework/enums'
import {
  parseDictExtra,
  stringifyDictExtraEntries,
  toDictExtraEntries,
} from '@panova/framework/lib/dict'
import { commonStatusField } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { getKeys } from '@panova/utils/object'
import { pick } from 'es-toolkit'
import { z } from 'zod'

export type { DictExtraEntry }

/** 字典项表单字段及基础校验结构 */
export const dictEntryFormSchema = z.object({
  label: z.string(),
  value: z.string(),
  description: z.string(),
  extra: z.string(),
  sort: z.number(),
  status: commonStatusField,
  builtin: z.literal([COMMON_STATUS.DISABLED, COMMON_STATUS.ENABLED]),
})

/** 字典项表单字段类型，extra 为扩展字段 JSON 字符串 */
export type DictItemFormValues = z.infer<typeof dictEntryFormSchema>

/** 新建字典项的初始值 */
const defaultDictItemForm: DictItemFormValues = {
  label: '',
  value: '',
  description: '',
  extra: '',
  sort: 0,
  status: COMMON_STATUS.ENABLED,
  builtin: COMMON_STATUS.DISABLED,
}

/** 字典项表单可写字段键集合 */
const dictEntryFormKeys = getKeys(defaultDictItemForm)

/**
 * 新增字典项的空表单
 *
 * @returns 全部字段为初始值的表单对象
 */
export function createDefaultDictItemForm(): DictItemFormValues {
  return { ...defaultDictItemForm }
}

/**
 * 编辑回显：从字典项行提取表单字段
 *
 * @param row 当前编辑的字典项行
 * @returns 可直接回显到表单的字段值，extra 已序列化为 JSON 字符串
 */
export function pickDictItemForm(row: SysDictEntryResult): DictItemFormValues {
  return {
    ...defaultDictItemForm,
    ...pick(row, dictEntryFormKeys),
    builtin: row.builtin ?? COMMON_STATUS.DISABLED,
    extra: stringifyDictExtraEntries(createDictExtraEntries(row)),
  }
}

/**
 * 将字典项 extra 转换为表单条目
 *
 * @param row 字典项行，不传时按空扩展处理
 * @returns 扩展字段的键值条目列表
 */
export function createDictExtraEntries(row?: Nullable<SysDictEntryResult>): DictExtraEntry[] {
  return toDictExtraEntries(parseDictExtra(row?.extra))
}

/**
 * 生成新增字典项接口参数；description / extra 为空时不提交这两个字段
 *
 * @param dictId 字典项归属的字典 id，取自左侧当前选中字典
 * @param value 表单提交值
 * @returns 新增字典项接口入参
 */
export function buildDictItemCreateParams(
  dictId: string,
  value: DictItemFormValues,
): SysDictItemCreateParams {
  return {
    dictId,
    label: value.label,
    value: value.value,
    sort: value.sort,
    status: value.status,
    builtin: value.builtin,
    ...(value.description
      ? { description: value.description }
      : {}),
    ...(value.extra
      ? { extra: value.extra }
      : {}),
  }
}

/**
 * 生成编辑字典项接口参数
 *
 * @param row 编辑前的字典项行，提供 id 与乐观锁 version
 * @param value 表单提交值
 * @returns 编辑字典项接口入参，含 id 与 version
 */
export function buildDictItemUpdateParams(
  row: SysDictEntryResult,
  value: DictItemFormValues,
): SysDictItemUpdateParams {
  return {
    ...withVersion(row),
    label: value.label,
    value: value.value,
    sort: value.sort,
    status: value.status,
    builtin: value.builtin,
    ...(value.description
      ? { description: value.description }
      : {}),
    ...(value.extra
      ? { extra: value.extra }
      : {}),
  }
}

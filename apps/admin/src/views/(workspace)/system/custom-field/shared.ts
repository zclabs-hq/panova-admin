import type {
  CustomFieldDefCreateParams,
  CustomFieldDefUpdateParams,
  SysCustomFieldDefResult,
} from '@panova/framework/service/api'
import { CUSTOM_FIELD_TYPE } from '@panova/framework/enums'
import { withVersion } from '@panova/framework/lib/version'
import { isOneOf } from '@panova/utils/value'
import { z } from 'zod'

/** 自定义字段键正则：小写字母开头，仅含小写字母、数字和下划线，长度 2~49，与后端一致 */
export const CUSTOM_FIELD_KEY_PATTERN = /^[a-z][a-z0-9_]{1,48}$/

/** 支持的 7 种自定义字段类型列表 */
const CUSTOM_FIELD_TYPE_VALUES: readonly CUSTOM_FIELD_TYPE[] = Object.freeze(Object.values(CUSTOM_FIELD_TYPE))

/**
 * 判断值是否为受支持的自定义字段类型枚举
 *
 * @param value 待校验的原始值
 * @returns 合法字段类型枚举时返回 true
 */
export function isCustomFieldType(value: unknown): value is CUSTOM_FIELD_TYPE {
  return isOneOf(CUSTOM_FIELD_TYPE_VALUES, value)
}

/** 自定义字段新增与编辑共用的表单字段结构 */
export const customFieldFormSchema = z.object({
  entityCode: z.string(),
  fieldKey: z.string(),
  label: z.string(),
  fieldType: z.enum(CUSTOM_FIELD_TYPE),
  dictCode: z.string(),
  optionsText: z.string(),
  required: z.boolean(),
  showInTable: z.boolean(),
  filterable: z.boolean(),
  permissionControlled: z.boolean(),
  sort: z.number(),
})

/** 自定义字段表单值类型 */
export type CustomFieldFormValues = z.infer<typeof customFieldFormSchema>

/** 新建自定义字段的初始表单值 */
const defaultCustomFieldForm: CustomFieldFormValues = {
  entityCode: '',
  fieldKey: '',
  label: '',
  fieldType: CUSTOM_FIELD_TYPE.TEXT,
  dictCode: '',
  optionsText: '',
  required: false,
  showInTable: true,
  filterable: true,
  permissionControlled: false,
  sort: 10,
}

/**
 * 解析逗号分隔的静态选项文本为去重后的非空字符串数组
 *
 * @param raw 表单中输入的逗号分隔选项文本
 * @returns 去空白并去重后的选项列表
 */
export function parseCustomFieldOptions(raw: string): string[] {
  const seen = new Set<string>()

  const result: string[] = []

  for (const segment of raw.split(/[,，]/)) {
    const trimmed = segment.trim()

    if (trimmed.length > 0 && !seen.has(trimmed)) {
      seen.add(trimmed)
      result.push(trimmed)
    }
  }

  return result
}

/**
 * 创建新增自定义字段表单默认值，优先带入当前筛选的业务实体
 *
 * @param defaultEntityCode 默认选中的业务实体编码
 * @returns 表单初始值
 */
export function createDefaultCustomFieldForm(defaultEntityCode = ''): CustomFieldFormValues {
  return {
    ...defaultCustomFieldForm,
    entityCode: defaultEntityCode,
  }
}

/**
 * 编辑回显：将后端字段定义映射为表单值
 *
 * @param row 当前编辑的自定义字段定义
 * @returns 可回显到表单的字段值
 */
export function pickCustomFieldForm(row: SysCustomFieldDefResult): CustomFieldFormValues {
  return {
    entityCode: row.entityCode,
    fieldKey: row.fieldKey,
    label: row.label,
    fieldType: isCustomFieldType(row.fieldType)
      ? row.fieldType
      : CUSTOM_FIELD_TYPE.TEXT,
    dictCode: row.dictCode ?? '',
    optionsText: (row.options ?? []).join(', '),
    required: row.required,
    showInTable: row.showInTable,
    filterable: row.filterable,
    permissionControlled: row.permissionControlled,
    sort: row.sort,
  }
}

/** 新增与编辑自定义字段共用的提交参数 */
type CustomFieldCommonParams = Pick<
  SysCustomFieldDefResult,
  'label' | 'fieldType' | 'dictCode' | 'options' | 'required' | 'showInTable' | 'filterable' | 'permissionControlled' | 'sort'
>

/**
 * 提取新增与编辑共用的自定义字段提交参数；仅 DICT 传递 dictCode，仅 SELECT 传递 options
 *
 * @param value 表单提交值
 * @returns 共用字段参数
 */
function buildCustomFieldCommonParams(value: CustomFieldFormValues): CustomFieldCommonParams {
  const dictCode = value.fieldType === CUSTOM_FIELD_TYPE.DICT
    ? value.dictCode.trim()
    : undefined

  const options = value.fieldType === CUSTOM_FIELD_TYPE.SELECT
    ? parseCustomFieldOptions(value.optionsText)
    : undefined

  return {
    label: value.label.trim(),
    fieldType: value.fieldType,
    ...(dictCode
      ? { dictCode }
      : {}),
    ...(options
      ? { options }
      : {}),
    required: value.required,
    showInTable: value.showInTable,
    filterable: value.filterable,
    permissionControlled: value.permissionControlled,
    sort: value.sort,
  }
}

/**
 * 生成新增自定义字段参数；仅 DICT 传递 dictCode，仅 SELECT 传递 options
 *
 * @param value 表单提交值
 * @returns 新增接口参数
 */
export function buildCustomFieldCreateParams(value: CustomFieldFormValues): CustomFieldDefCreateParams {
  return {
    entityCode: value.entityCode.trim(),
    fieldKey: value.fieldKey.trim(),
    ...buildCustomFieldCommonParams(value),
  }
}

/**
 * 生成编辑自定义字段参数，实体编码与字段键不提交
 *
 * @param row 编辑前的定义行，提供 id 与乐观锁 version
 * @param value 表单提交值
 * @returns 更新接口参数
 */
export function buildCustomFieldUpdateParams(
  row: SysCustomFieldDefResult,
  value: CustomFieldFormValues,
): CustomFieldDefUpdateParams {
  return {
    ...withVersion(row),
    ...buildCustomFieldCommonParams(value),
  }
}

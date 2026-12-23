import type { I18nFn } from '@panova/framework/locales'
import type { FilterOperator, SysDictResult, TableFilterFieldCandidateResult } from '@panova/framework/service/api'
import type { DataTableColumn } from '../types'
import { FILTER_DEFAULT_VALUE_MODE, FILTER_OPTION_TYPE } from '@panova/framework/enums'
import { EMPTY_VALUE_PLACEHOLDER, joinDisplayParts } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { actionsColumn } from '../utils/column'
import { getFilterOperatorOptionLabel } from './operators'

/** 操作符列的只读文案最多展示的操作符个数，其余折叠成 +N */
const OPERATOR_SUMMARY_COUNT = 2

/**
 * 列宽按行内编辑控件预留空间，最小列宽避免拖动后挤压输入和下拉按钮
 * @param t 当前语言的翻译函数
 */
export function createTableFilterSettingsColumns(
  t: I18nFn,
): DataTableColumn<TableFilterFieldCandidateResult>[] {
  return [
    {
      id: 'fieldName',
      accessorFn: row => row.configuration?.fieldName ?? row.label,
      header: t('advancedFilter.displayName'),
      size: 140,
      minSize: 140,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      id: 'i18nKey',
      accessorFn: row => row.configuration?.i18nKey ?? row.i18nKey,
      header: t('advancedFilter.i18nKey'),
      size: 180,
      minSize: 180,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      accessorKey: 'fieldKey',
      header: t('advancedFilter.fieldKey'),
      size: 150,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      id: 'displayOrder',
      accessorFn: row => row.configuration?.displayOrder,
      header: t('fields.sort'),
      size: 100,
      minSize: 100,
    },
    {
      id: 'allowedOperators',
      accessorFn: row => row.configuration?.allowedOperators ?? row.allowedOperators,
      header: t('advancedFilter.allowedOperators'),
      size: 220,
      minSize: 220,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      id: 'defaultOperator',
      accessorFn: row => row.configuration?.defaultOperator ?? row.defaultOperator,
      header: t('advancedFilter.defaultOperator'),
      size: 180,
      minSize: 180,
    },
    {
      id: 'valueSource',
      accessorFn: row => row.configuration?.valueSource ?? row.valueSourceTypes[0],
      header: t('advancedFilter.optionSource'),
      size: 120,
      minSize: 120,
    },
    {
      id: 'valueSourceKey',
      accessorFn: row => row.configuration?.valueSourceKey ?? row.valueSourceKey,
      header: t('advancedFilter.dataDictionary'),
      size: 240,
      minSize: 220,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      id: 'defaultValue',
      accessorFn: row => row.configuration?.defaultValue,
      header: t('advancedFilter.defaultValue'),
      size: 180,
      minSize: 160,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      id: 'submitTarget',
      accessorFn: row => row.configuration?.submitTarget ?? row.submitTarget,
      header: t('advancedFilter.submitTarget'),
      size: 140,
      minSize: 140,
    },
    {
      id: 'basicBarVisible',
      accessorFn: row => row.configuration?.basicBarVisible,
      header: t('advancedFilter.defaultVisible'),
      size: 80,
      minSize: 80,
    },
    {
      id: 'basicBarPinned',
      accessorFn: row => row.configuration?.basicBarPinned,
      header: t('advancedFilter.fixedField'),
      size: 80,
      minSize: 80,
    },
    {
      id: 'queryRequired',
      accessorFn: row => row.configuration?.queryRequired,
      header: t('advancedFilter.queryRequired'),
      size: 80,
      minSize: 80,
    },
    {
      id: 'basicBarWidth',
      accessorFn: row => row.configuration?.basicBarWidth ?? row.basicBarWidth,
      header: t('advancedFilter.layoutSpan'),
      size: 100,
      minSize: 100,
    },
    {
      id: 'basicBarMaxWidth',
      accessorFn: row => row.configuration?.basicBarMaxWidth ?? row.basicBarMaxWidth,
      header: t('advancedFilter.layoutSpanMax'),
      size: 100,
      minSize: 100,
    },
    {
      id: 'filterActive',
      accessorFn: row => row.configuration?.filterActive,
      header: t('advancedFilter.filterEnabled'),
      size: 80,
      minSize: 80,
    },
    actionsColumn(t, { size: 80, minSize: 80 }),
  ]
}

/**
 * 字段可用操作符的本地化名称，已保存配置优先
 * @param operatorLabel 取操作符名称的函数
 * @param field 候选字段行
 */
function operatorLabels(operatorLabel: (operator: FilterOperator) => string, field: TableFilterFieldCandidateResult) {
  return (field.configuration?.allowedOperators ?? field.allowedOperators)
    .map(operator => getFilterOperatorOptionLabel(operatorLabel, operator))
}

/**
 * 操作符列的只读文案，最多展示两个操作符，其余折叠成 +N
 * @param t 当前语言的翻译函数
 * @param operatorLabel 取操作符名称的函数
 * @param field 候选字段行
 */
export function operatorSummary(t: I18nFn, operatorLabel: (operator: FilterOperator) => string, field: TableFilterFieldCandidateResult) {
  const labels = operatorLabels(operatorLabel, field)

  const summary = labels.slice(0, OPERATOR_SUMMARY_COUNT).join(t('common.listSeparator'))

  return labels.length > OPERATOR_SUMMARY_COUNT
    ? `${summary} +${labels.length - OPERATOR_SUMMARY_COUNT}`
    : summary
}

/**
 * 操作符列悬浮时展示的全部已开放操作符
 * @param t 当前语言的翻译函数
 * @param operatorLabel 取操作符名称的函数
 * @param field 候选字段行
 */
export function operatorTitle(t: I18nFn, operatorLabel: (operator: FilterOperator) => string, field: TableFilterFieldCandidateResult) {
  return operatorLabels(operatorLabel, field).join(t('common.listSeparator'))
}

/**
 * 选项方式列的只读文案；没有来源时显示占位
 * @param optionTypeName 取选项来源名称的函数
 * @param field 候选字段行
 */
export function optionTypeLabel(optionTypeName: (type: string) => string, field: TableFilterFieldCandidateResult) {
  const valueSource = field.configuration?.valueSource ?? field.valueSourceTypes[0]

  return valueSource == null
    ? EMPTY_VALUE_PLACEHOLDER
    : optionTypeName(valueSource)
}

/**
 * 数据字典列的只读文案
 * 直接输入的字段没有字典；对得上字典清单时带上名称，否则只显示编码
 * @param field 候选字段行
 * @param dicts 可作为选项来源的字典
 */
export function optionKeyLabel(field: TableFilterFieldCandidateResult, dicts: SysDictResult[]) {
  const valueSource = field.configuration?.valueSource ?? field.valueSourceTypes[0]

  const valueSourceKey = field.configuration?.valueSourceKey ?? field.valueSourceKey

  if (valueSource === FILTER_OPTION_TYPE.NONE || valueSourceKey == null || valueSourceKey.length === 0) {
    return EMPTY_VALUE_PLACEHOLDER
  }
  if (valueSource !== FILTER_OPTION_TYPE.DICT) {
    return valueSourceKey
  }

  const dict = dicts.find(item => item.code === valueSourceKey)

  return dict == null
    ? valueSourceKey
    : joinDisplayParts([dict.name, dict.code])
}

/**
 * 提交方式列的只读文案
 * @param submitTargetName 取提交位置名称的函数，空值显示占位
 * @param field 候选字段行
 */
export function submitTargetLabel(submitTargetName: (target: Nullish<string>) => string, field: TableFilterFieldCandidateResult) {
  return submitTargetName(field.configuration?.submitTarget ?? field.submitTarget)
}

/**
 * 从「最近 N 天」默认值里取出可编辑的天数；对不上这种结构时返回空串
 * @param value 可能为相对天数配置的默认值
 */
export function relativeDaysText(value: unknown) {
  if (typeof value !== 'object' || value == null || Reflect.get(value, 'mode') !== FILTER_DEFAULT_VALUE_MODE.RELATIVE_DAYS) {
    return ''
  }

  const days = Reflect.get(value, 'days')

  return typeof days === 'number'
    ? String(days)
    : ''
}

/**
 * 默认值列的只读摘要；相对天数单独翻译，其余直接转成文本
 * @param t 当前语言的翻译函数
 * @param field 候选字段行
 */
export function defaultValueSummary(t: I18nFn, field: TableFilterFieldCandidateResult) {
  const value = field.configuration?.defaultValue

  if (!isPresent(value)) {
    return EMPTY_VALUE_PLACEHOLDER
  }

  const days = relativeDaysText(value)

  return days.length > 0
    ? `${t('advancedFilter.relativeDays')} ${days}`
    : String(value)
}

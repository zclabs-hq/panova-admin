import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { TableCustomFieldResult } from '@panova/framework/service/api'
import type { ComputedRef } from 'vue'
import { CUSTOM_FIELD_TYPE } from '@panova/framework/enums'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { computed } from 'vue'

/** 含扩展字段映射的业务行约束 */
export interface ExtFieldsRow {
  extFields?: Record<string, unknown>
}

/**
 * 格式化单个自定义字段单元格展示值
 *
 * @param def 字段定义
 * @param value 单元格原始值
 * @param t 翻译函数
 * @param labels 当前字典的值与显示名称，仅字典列需要
 * @returns 展示文本
 */
function formatCustomFieldCell(
  def: TableCustomFieldResult,
  value: unknown,
  t: I18nFn,
  labels?: ReadonlyMap<string, string>,
): string {
  if (value == null || value === '') {
    return EMPTY_VALUE_PLACEHOLDER
  }

  if (def.fieldType === CUSTOM_FIELD_TYPE.BOOLEAN) {
    if (typeof value === 'boolean') {
      return value
        ? t('common.yes')
        : t('common.no')
    }
    return EMPTY_VALUE_PLACEHOLDER
  }

  const text = String(value)

  return labels?.get(text) ?? text
}

/**
 * 将 showInTable 为 true 的自定义字段定义转换为数据表格列，列 ID 使用 `ext.<fieldKey>` 与高级筛选保持一致
 *
 * @param defs 当前实体已启用的自定义字段定义列表
 * @param t 翻译函数
 * @param dict 字典读取方法，用于格式化 DICT 类型自定义字段
 * @returns TanStack Table 列定义列表
 */
export function buildCustomFieldColumns<TRow extends ExtFieldsRow>(
  defs: readonly TableCustomFieldResult[],
  t: I18nFn,
  dict: UseDictReturn,
): DataTableColumn<TRow>[] {
  // 同一字典的列共用一份名称索引，字典或语言变化时重新计算
  const labelsByCode = new Map<string, ComputedRef<Map<string, string>>>()

  /**
   * 读取指定字典的名称索引
   * @param code 字典编码
   */
  function labelsFor(code: string) {
    let labels = labelsByCode.get(code)

    if (!labels) {
      labels = computed(() => new Map(dict.optionsOf(code).map(option => [
        String(option.value),
        option.label,
      ])))
      labelsByCode.set(code, labels)
    }
    return labels
  }

  return defs
    .filter(def => def.showInTable)
    .map((def): DataTableColumn<TRow> => {
      const isNumeric = def.fieldType === CUSTOM_FIELD_TYPE.NUMBER || def.fieldType === CUSTOM_FIELD_TYPE.DECIMAL

      const labels = def.fieldType === CUSTOM_FIELD_TYPE.DICT
        ? labelsFor(def.dictCode ?? '')
        : undefined

      return {
        id: `ext.${def.fieldKey}`,
        header: def.label,
        accessorFn: row => row.extFields?.[def.fieldKey],
        size: isNumeric
          ? 120
          : 140,
        meta: isNumeric
          ? { align: 'right', headerAlign: 'center' }
          : { ellipsis: true },
        cell: ({ getValue }) => formatCustomFieldCell(def, getValue(), t, labels?.value),
      }
    })
}

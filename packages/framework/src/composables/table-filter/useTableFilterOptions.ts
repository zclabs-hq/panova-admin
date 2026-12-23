import type { TableFilterFieldResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { useDict } from '@panova/framework/composables/useDict'
import { FILTER_OPTION_TYPE } from '@panova/framework/enums'

/**
 * 筛选值的下拉选项，从登录时加载的全局字典或字段自带的固定选项一次读出，搜索交给下拉框在本地完成
 * @param fixedLabel 固定选项的显示名称，参数为选项值和所属字段，不同字段的同名值可以显示不同名称；未提供时直接显示选项值
 */
export function useTableFilterOptions(
  fixedLabel: (value: string, field: TableFilterFieldResult) => string = value => value,
) {
  /** 复用全局字典缓存，避免相同字典重复请求 */
  const dict = useDict()

  /**
   * 按字段的选项来源读取全部选项；筛选值统一按字符串提交，搜索同时匹配名称和值
   * @param field 运行时字段
   */
  function getFieldOptions(field: TableFilterFieldResult): SelectOption<string>[] {
    // 字段的原始选项，字典项的值可能是数字
    let options: Array<Pick<SelectOption, 'value' | 'label' | 'disabled'>> = []

    if (field.valueSource === FILTER_OPTION_TYPE.DICT && field.valueSourceKey != null) {
      options = dict.optionsOf(field.valueSourceKey)
    }
    else if (field.valueSource === FILTER_OPTION_TYPE.FIXED) {
      options = (field.options ?? []).map(value => ({
        value,
        label: fixedLabel(value, field),
      }))
    }

    return options.map(option => ({
      value: String(option.value),
      label: option.label,
      disabled: option.disabled ?? false,
      searchText: `${option.label} ${option.value}`,
    }))
  }

  return { getFieldOptions }
}

import { useDict } from '@panova/framework/composables/useDict'
import { formatDate, formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { toFiniteNumber } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** 字段值的展示格式；不传时原样显示 */
export type FieldValueFormat = 'amount' | 'date' | 'datetime' | 'boolean'

/** 字段取值的展示声明 */
export interface FieldValueDeclaration {
  /** 选项值的字典编码，取值经字典翻译 */
  dict?: string
  /** 值的展示格式 */
  format?: FieldValueFormat
}

/**
 * 按字段声明翻译字典值、格式化金额和日期，审批详情和操作日志共用
 *
 * @returns 单个取值的格式化方法
 */
export function useFieldValueFormat() {
  const { t, locale } = useI18n()

  /** 不限编码的字典读取 */
  const dict = useDict()

  /** 金额按当前语言显示千分位和两位小数 */
  const amountFormat = computed(() => new Intl.NumberFormat(locale.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }))

  /**
   * 单个非空取值的展示文本；空值由调用方决定显示方式
   *
   * @param value 原值，对象按 JSON 显示
   * @param declared 字段声明
   * @returns 展示文本，翻译或格式化不了时为原值文本
   */
  function formatFieldValue(value: unknown, declared: FieldValueDeclaration | undefined): string {
    if (typeof value === 'object')
      return JSON.stringify(value)

    const raw = String(value)

    if (declared?.dict)
      return dict.optionsOf(declared.dict).find(option => String(option.value) === raw)?.label ?? raw
    if (declared?.format === 'boolean' && (raw === 'true' || raw === 'false')) {
      return t(raw === 'true'
        ? 'common.yes'
        : 'common.no')
    }
    if (declared?.format === 'amount') {
      const amount = toFiniteNumber(value)

      return amount == null
        ? raw
        : amountFormat.value.format(amount)
    }
    if (declared?.format === 'date')
      return formatDate(raw)
    if (declared?.format === 'datetime')
      return formatDisplayDateTime(raw)
    return raw
  }

  return { formatFieldValue }
}

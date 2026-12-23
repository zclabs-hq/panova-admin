import type { OperationFieldChangeResult } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import type { OperationLogField, OperationLogLookup } from '../definition'
import type { TextInsertion } from '../shared/timeline'
import { useFieldValueFormat } from '@panova/framework/composables/useFieldValueFormat'
import { useAuthStore } from '@panova/framework/stores/auth'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { toFiniteNumber } from '@panova/utils/value'
import { computed, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { findTextInsertion } from '../shared/timeline'

/** 一个修改字段的展示内容 */
export interface OperationFieldView {
  /** 属性名 */
  field: string
  /** 字段名称 */
  label: string
  /** set 为创建时的取值，change 为前后对比，remove 为删除前的取值 */
  mode: 'set' | 'change' | 'remove'
  /** 修改前的展示值 */
  before: string
  /** 修改后的展示值 */
  after: string
  /** 数字类字段的差额，带正负号；不是数字或没有变化时为 null */
  delta: Nullable<string>
  /** 文本只发生插入时的新增部分；其他情况为 null */
  insertion: Nullable<TextInsertion>
}

/** 文本超过该长度才标出新增部分，短文本直接显示前后值 */
const LONG_TEXT_LENGTH = 30

/**
 * 按页面声明把修改字段转成展示内容：名称取声明，选项值经字典翻译，ID 显示当前名称，数字显示差额
 *
 * @param fields 页面声明的字段
 * @returns 字段名称和修改内容的转换方法
 */
export function useOperationFieldDisplay(fields: MaybeRefOrGetter<Record<string, OperationLogField>>) {
  const { t, locale } = useI18n()

  /** 按声明翻译字典值、格式化金额和日期 */
  const { formatFieldValue } = useFieldValueFormat()

  /** 当前用户所属的组织和部门，用于把 ID 显示成名称 */
  const authStore = useAuthStore()

  /** 金额差额带正负号，小数位与金额一致 */
  const amountDeltaFormat = computed(() => new Intl.NumberFormat(locale.value, { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' }))

  /** 差额的数字格式，保留原有小数 */
  const deltaFormat = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 6, signDisplay: 'exceptZero' }))

  /**
   * 字段名称；未声明的字段显示属性名
   *
   * @param field 属性名
   * @returns 字段名称
   */
  function labelOf(field: string): string {
    const declared = toValue(fields)[field]

    return declared
      ? t(declared.label)
      : field
  }

  /**
   * 按 ID 取当前用户所属组织或部门的名称
   *
   * @param kind 组织或部门
   * @param id ID 文本
   * @returns 名称；不在当前用户范围内时为 undefined
   */
  function lookupName(kind: OperationLogLookup, id: string): string | undefined {
    const summaries = kind === 'org'
      ? authStore.orgs
      : authStore.depts

    return summaries.find(item => item.id === id)?.name
  }

  /**
   * 单个取值的展示文本
   *
   * @param value 接口返回的 JSON 值
   * @param declared 字段声明
   * @param original 是否显示原始值，不经字典、名称和格式转换
   * @returns 展示文本
   */
  function valueText(value: unknown, declared: OperationLogField | undefined, original: boolean): string {
    if (value == null)
      return EMPTY_VALUE_PLACEHOLDER
    if (value === '')
      return t('page.log.value.empty')
    if (typeof value === 'object')
      return JSON.stringify(value)
    if (original)
      return String(value)
    if (declared?.lookup) {
      const raw = String(value)

      return lookupName(declared.lookup, raw) ?? raw
    }
    return formatFieldValue(value, declared)
  }

  /**
   * 数字类字段的差额
   *
   * @param change 字段修改
   * @param declared 字段声明
   * @returns 带正负号的差额；不适用时为 null
   */
  function deltaOf(change: OperationFieldChangeResult, declared: OperationLogField | undefined): Nullable<string> {
    // 字典和 ID 字段即使是数字也不算差额
    const numeric = !declared?.dict && !declared?.lookup
      && (declared?.format === 'amount' || change.valueType === 'number')

    if (!numeric)
      return null

    const before = toFiniteNumber(change.before)

    const after = toFiniteNumber(change.after)

    if (before == null || after == null || change.before == null || change.after == null || before === after)
      return null
    return (declared?.format === 'amount'
      ? amountDeltaFormat
      : deltaFormat).value.format(after - before)
  }

  /**
   * 转成一个字段的展示内容；脱敏值只显示已脱敏
   *
   * @param change 接口返回的字段修改
   * @param original 是否显示原始值，完整日志页的“显示原始值”开关使用
   * @returns 展示内容
   */
  function describe(change: OperationFieldChangeResult, original = false): OperationFieldView {
    const declared = toValue(fields)[change.field]

    // 创建时没有旧行，删除时没有新行
    const mode = change.beforePresent === false
      ? 'set'
      : change.afterPresent === false
        ? 'remove'
        : 'change'

    if (change.masked === true) {
      return {
        field: change.field,
        label: labelOf(change.field),
        mode,
        before: t('page.log.value.masked'),
        after: t('page.log.value.masked'),
        delta: null,
        insertion: null,
      }
    }

    // 普通文本字段两端都是长文本时才找新增部分；字典、ID 和格式化字段不算
    const plainText = !declared?.dict && !declared?.lookup && !declared?.format

    const insertion = mode === 'change' && plainText && typeof change.before === 'string'
      && typeof change.after === 'string' && change.after.length > LONG_TEXT_LENGTH
      ? findTextInsertion(change.before, change.after)
      : null

    return {
      field: change.field,
      label: labelOf(change.field),
      mode,
      before: valueText(change.before, declared, original),
      after: valueText(change.after, declared, original),
      delta: mode === 'change'
        ? deltaOf(change, declared)
        : null,
      insertion,
    }
  }

  return {
    labelOf,
    describe,
  }
}

import type { TableFilterFieldResult } from '@panova/framework/service/api'
import { isPresent } from '@panova/utils/value'

/**
 * 比较字段值序列化后的内容，判断默认值是否变化
 * @param left 原字段值
 * @param right 新字段值
 */
function sameFilterPayload(left: unknown, right: unknown) {
  return JSON.stringify(left ?? null) === JSON.stringify(right ?? null)
}

/**
 * 设置保存后重排基础栏字段
 * 已在栏里且还开放的字段保持原顺序；刚改成默认展示或固定的字段补到后面
 * @param options 重试前后字段目录和用户当前展示字段
 * @param options.previousFields 重试前可用的字段目录
 * @param options.nextFields 重试后最新字段目录
 * @param options.visibleFieldKeys 用户当前选择展示的字段键，保留其相对顺序
 */
export function reconcileVisibleFieldKeys(options: {
  previousFields: TableFilterFieldResult[]
  nextFields: TableFilterFieldResult[]
  visibleFieldKeys: string[]
}): string[] {
  const previousByKey = new Map(options.previousFields.map(field => [field.fieldKey, field]))

  const nextKeys = new Set(options.nextFields.map(field => field.fieldKey))

  const nextVisible = options.visibleFieldKeys.filter(fieldKey => nextKeys.has(fieldKey))

  const visibleKeySet = new Set(nextVisible)

  for (const field of options.nextFields) {
    if (visibleKeySet.has(field.fieldKey)) {
      continue
    }

    const previous = previousByKey.get(field.fieldKey)

    const nowDefault = field.basicBarVisible || field.basicBarPinned || field.queryRequired

    // 旧配置已要求展示时不再补回，避免覆盖用户主动隐藏
    const wasDefault = previous != null && (previous.basicBarVisible || previous.basicBarPinned || previous.queryRequired)

    if (nowDefault && (previous == null || !wasDefault)) {
      nextVisible.push(field.fieldKey)
    }
  }

  return nextVisible
}

/**
 * 判断设置保存后是否用新默认值替换基础栏当前值
 * 用户自己填过的条件留下；空值、还停在旧默认值、或选项来源已经变了的才替换
 * @param options 新旧字段及当前草稿值，用于决定是否更新默认值
 * @param options.previousField 重试前字段配置
 * @param options.nextField 重试后字段配置
 * @param options.currentValue 当前草稿中的值，非空用户输入需要保留
 */
export function shouldReplaceBasicValueAfterSettings(options: {
  previousField?: TableFilterFieldResult
  nextField: TableFilterFieldResult
  currentValue: unknown
}): boolean {
  const { previousField, nextField, currentValue } = options

  const empty = !isPresent(currentValue)

  if (previousField == null) {
    return empty && isPresent(nextField.defaultValue)
  }

  // 选项来源改变时原值可能已不适用
  const sourceChanged = previousField.valueSource !== nextField.valueSource
    || (previousField.valueSourceKey ?? '') !== (nextField.valueSourceKey ?? '')

  if (sourceChanged) {
    return true
  }

  const defaultChanged = !sameFilterPayload(previousField.defaultValue, nextField.defaultValue)

  if (!defaultChanged) {
    return false
  }

  return empty || sameFilterPayload(currentValue, previousField.defaultValue)
}

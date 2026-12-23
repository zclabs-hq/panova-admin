import type { I18nFn } from '@panova/framework/locales'

/**
 * 分别显示 null、布尔值、零和空字符串，保留字段变更的真实含义
 * @param value 需要展示的数据变更字段值
 * @param t 当前语言的翻译函数
 */
export function formatLogScalar(value: unknown, t: I18nFn): string {
  if (value === null) {
    return t('page.log.value.null')
  }
  if (value === false) {
    return t('page.log.value.false')
  }
  if (value === true) {
    return t('page.log.value.true')
  }
  if (value === 0) {
    return '0'
  }
  if (value === '') {
    return t('page.log.value.empty')
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint') {
    return String(value)
  }
  return JSON.stringify(value)
}

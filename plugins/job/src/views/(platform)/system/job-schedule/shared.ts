import { dayjs, formatDisplayDateTime, hasExplicitOffset } from '@panova/framework/lib/dayjs'
import { BUSINESS_DATE_ZONE } from '@panova/framework/lib/time-zone'

/** 原生执行器地址列表用逗号分隔多个地址 */
const JOB_ADDRESS_SEPARATOR = ','

/**
 * 把原生地址列表拆成单个地址并去掉首尾空白，空文本得到空数组
 * 保留空项，由调用方决定忽略还是按无效地址提示
 * @param value 执行器分组保存的地址列表
 */
export function parseJobAddressList(value: Nullish<string>): string[] {
  return value
    ? value.split(JOB_ADDRESS_SEPARATOR).map(address => address.trim())
    : []
}

/**
 * 把选中的地址拼成原生地址列表，用于手动执行时指定执行器
 * @param addresses 已校验的执行器地址
 */
export function joinJobAddressList(addresses: readonly string[]): string {
  return addresses.join(JOB_ADDRESS_SEPARATOR)
}

/**
 * 将调度接口时间转为展示文本，缺少偏移时按上海时区解释，不用于提交参数
 *
 * @param value 接口返回的日期时间文本
 */
export function jobDateTimeISO(value: string): string {
  if (!value || !dayjs(value).isValid())
    return ''

  const parsed = hasExplicitOffset(value)
    ? dayjs(value)
    : dayjs.tz(value, BUSINESS_DATE_ZONE)

  return parsed.isValid()
    ? parsed.toISOString()
    : ''
}

/**
 * 任务日期统一通过项目格式化方法展示，使用用户当前时区
 * @param value 任务接口的日期时间，空值显示公共占位符
 */
export function formatJobDateTime(value?: string): string {
  return formatDisplayDateTime(value
    ? jobDateTimeISO(value)
    : undefined)
}

/**
 * 手动地址须是完整 HTTP(S) URL，逗号仍保留给原生地址列表分隔
 * @param value 已去除外围空白的候选地址
 */
export function isJobExecutorAddress(value: string): boolean {
  if (!/^https?:\/\//i.test(value) || /[\s,]/.test(value))
    return false
  try {
    // 仅校验 URL 结构，不访问或规范化用户指定的地址
    const address = new URL(value)

    return Boolean(address.hostname) && (address.protocol === 'http:' || address.protocol === 'https:')
  }
  catch {
    return false
  }
}

/**
 * 把原生调度结果中的换行和强调标记转为纯文本，页面仍通过文本插值显示
 * @param message 调度或执行结果说明
 */
export function decodeJobLogText(message?: string): string {
  return (message ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:b|span)\b[^>]*>/gi, '')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', '\'')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
}

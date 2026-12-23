import type { z } from 'zod'

// 系统设置页的表单校验：IP 黑白名单的地址格式，以及不经过 TanStack Form 时按字段整理的错误

/** IP 黑名单与白名单的规则条数上限，与后端一致 */
export const IP_RULE_MAX_COUNT = 200

/** IP 规则地址的最大长度，与后端一致 */
export const IP_RULE_ADDRESS_MAX_LENGTH = 64

/** IP 规则备注的最大长度，与后端一致 */
export const IP_RULE_REMARK_MAX_LENGTH = 100

/** IPv4 地址，每段 0 到 255，不带前导 0，与后端 IpUtils 一致 */
const IPV4_PATTERN = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/

/** 网段前缀长度只允许 1 到 3 位数字 */
const IP_PREFIX_PATTERN = /^\d{1,3}$/

/**
 * 判断是否为单个 IP 或网段，如 203.0.113.7、203.0.113.0/24、2001:db8::/32，规则与后端 IpUtils 一致
 *
 * @param text 输入的地址
 * @returns 格式正确时为 true
 */
export function isIpRange(text: string): boolean {
  const separator = text.indexOf('/')

  const address = separator < 0
    ? text
    : text.slice(0, separator)

  // 是否为 IPv6 地址；带冒号的按 IPv6 解析，借浏览器的 URL 解析校验格式
  const ipv6 = address.includes(':')

  if (ipv6
    ? !URL.canParse(`http://[${address}]`)
    : !IPV4_PATTERN.test(address)) {
    return false
  }
  if (separator < 0) {
    return true
  }

  const prefix = text.slice(separator + 1)

  return IP_PREFIX_PATTERN.test(prefix) && Number(prefix) <= (ipv6 ? 128 : 32)
}

/**
 * IP 和网段里不会有空格，输入时直接去掉首尾空白
 *
 * @param value 输入的地址
 * @returns 去掉首尾空白的地址
 */
export function normalizeIpAddress(value: string): string {
  return value.trim()
}

/**
 * 把 Zod 校验错误按字段路径整理，供不经过 TanStack Form 的表单直接显示
 *
 * @param error Zod 校验错误
 * @returns 字段路径（如 feishuLogin.appId、rules.0.address）到错误文案的映射，每个字段只保留第一条
 */
export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {}

  for (const issue of error.issues) {
    errors[issue.path.map(String).join('.')] ??= issue.message
  }
  return errors
}

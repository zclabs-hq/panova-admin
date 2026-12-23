import { MESSAGE_CHANNEL } from '@panova/framework/enums'

// 消息渠道外部地址的规范化和格式校验，与后端 MessageAddress 的规则一致

/** 消息外部地址的格式，与后端 MessageAddress 一致：邮箱只查基本结构，手机号可带国际区号前缀 + */
const MESSAGE_ADDRESS_PATTERN = {
  EMAIL: /^[^@\s]{1,64}@[^\s@][^\s.@]*\.[^\s@]+$/,
  PHONE: /^\+?\d{6,20}$/,
}

/** 消息外部地址的最大长度，与后端一致 */
const MESSAGE_ADDRESS_MAX_LENGTH = 254

/**
 * 规范化消息外部地址，与后端使用相同的去重规则：邮箱转小写，手机号去掉空格和短横线
 * @param channel 邮件或短信渠道
 * @param raw 输入的地址
 * @returns 规范化后的地址
 */
export function normalizeMessageAddress(channel: MESSAGE_CHANNEL, raw: string): string {
  const trimmed = raw.trim()

  return channel === MESSAGE_CHANNEL.EMAIL
    ? trimmed.toLowerCase()
    : trimmed.replace(/[\s-]/g, '')
}

/**
 * 判断消息外部地址格式是否正确；站内信没有外部地址，始终返回 false
 * @param channel 邮件或短信渠道
 * @param raw 输入的地址
 * @returns 格式正确时为 true
 */
export function isMessageAddress(channel: MESSAGE_CHANNEL, raw: string): boolean {
  const value = normalizeMessageAddress(channel, raw)

  if (value.length > MESSAGE_ADDRESS_MAX_LENGTH)
    return false
  if (channel === MESSAGE_CHANNEL.EMAIL)
    return MESSAGE_ADDRESS_PATTERN.EMAIL.test(value)
  return channel === MESSAGE_CHANNEL.SMS && MESSAGE_ADDRESS_PATTERN.PHONE.test(value)
}

import { sha256 as hashSha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

/**
 * 生成 UUID v4
 * `crypto.randomUUID` 只在安全上下文可用；通过局域网 IP 访问 http 开发服务时会缺失，回退到 `getRandomValues`
 */
export function generateUuid(): string {
  const cryptoApi = globalThis.crypto

  if (typeof cryptoApi?.randomUUID === 'function') {
    return cryptoApi.randomUUID()
  }
  return generateUuidFromRandomValues(cryptoApi)
}

/**
 * 用 `getRandomValues` 组装 RFC 4122 UUID v4，覆盖 `randomUUID` 不可用的运行环境
 * @param cryptoApi 浏览器的加密随机数 API，缺失时拒绝生成 UUID
 */
function generateUuidFromRandomValues(cryptoApi: Crypto | undefined): string {
  if (typeof cryptoApi?.getRandomValues !== 'function') {
    throw new TypeError('Web Crypto is unavailable')
  }

  const bytes = cryptoApi.getRandomValues(new Uint8Array(16))

  bytes[6] = (bytes[6] & 0x0F) | 0x40
  bytes[8] = (bytes[8] & 0x3F) | 0x80

  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/**
 * 取 [0, max) 的均匀随机整数
 * 使用加密安全随机源，并丢弃尾部不完整区间，避免取模导致概率偏差
 * @param max 随机范围上限（不含），需为正整数
 * @returns [0, max) 内均匀分布的随机整数
 */
function secureRandomIndex(max: number): number {
  const buffer = new Uint32Array(1)

  // 可被范围上限整除的采样边界，避免取模偏差
  const limit = Math.floor(0x100000000 / max) * max

  let value = 0
  do {
    crypto.getRandomValues(buffer)
    value = buffer[0]
  } while (value >= limit)
  return value % max
}

/** 随机串默认使用的字符：小写字母和数字，可直接用作 ID 片段 */
const LOWER_ALPHANUMERIC = 'abcdefghijklmnopqrstuvwxyz0123456789'

/**
 * 生成均匀分布的随机串，如流程节点、表单控件的 ID 片段
 * @param length 长度
 * @param alphabet 可选字符，默认小写字母和数字
 * @returns 随机串
 */
function generateRandomString(length: number, alphabet: string = LOWER_ALPHANUMERIC): string {
  return Array.from({ length }, () => alphabet[secureRandomIndex(alphabet.length)]).join('')
}

/**
 * 生成不与已用 ID 重复的「前缀 + 随机串」ID，如表单控件的 f 加 6 位、流程节点的 branch_ 加 10 位
 * @param prefix 前缀，含分隔符
 * @param length 随机串长度
 * @param taken 已用的 ID
 * @returns 新 ID
 */
export function generateUniqueId(prefix: string, length: number, taken: ReadonlySet<string>): string {
  let id = ''

  do {
    id = `${prefix}${generateRandomString(length)}`
  } while (taken.has(id))
  return id
}

/** 随机密码的最短长度；密码策略要求更长时按策略长度生成 */
const GENERATED_PASSWORD_MIN_LENGTH = 16

/**
 * 生成包含大小写字母、数字和特殊字符的随机密码，随机源使用 Web Crypto
 * @param minLength 密码策略要求的最小长度；实际长度取它与 16 中的较大值
 * @returns 打乱顺序后的随机密码，保证每类字符至少出现一次
 */
export function generatePassword(minLength = GENERATED_PASSWORD_MIN_LENGTH): string {
  // 1. 按密码策略确定长度，并准备排除易混淆字符的候选集合
  const length = Math.max(GENERATED_PASSWORD_MIN_LENGTH, minLength)

  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'

  const lower = 'abcdefghjkmnpqrstuvwxyz'

  const digits = '23456789'

  const symbols = '!@#$%&*'

  const all = upper + lower + digits + symbols

  // 2. 每类字符至少取一个，剩余位置从全部候选字符中随机补足
  const mandatory = [
    upper[secureRandomIndex(upper.length)],
    lower[secureRandomIndex(lower.length)],
    digits[secureRandomIndex(digits.length)],
    symbols[secureRandomIndex(symbols.length)],
  ]

  const rest = Array.from({ length: length - mandatory.length }, () =>
    all[secureRandomIndex(all.length)])

  const chars = [
    ...mandatory,
    ...rest,
  ]

  // 3. 用 Fisher–Yates 洗牌，避免必选字符总是出现在密码开头
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomIndex(i + 1)

    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

/**
 * 生成登录和改密提交前的 SHA-256 摘要，不依赖浏览器 Web Crypto
 *
 * @param message 待摘要的原文
 * @returns 64 位小写十六进制摘要字符串
 */
export async function sha256(message: string): Promise<string> {
  return bytesToHex(hashSha256(new TextEncoder().encode(message)))
}

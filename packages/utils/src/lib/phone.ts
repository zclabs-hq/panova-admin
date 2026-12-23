/** 国际区号选项：地区标识用于取地区名称，区号拼在号码前组成 E.164 格式 */
export interface PhoneCountryCode {
  /** 地区标识，对应 `phone.region` 下的文案 */
  region: string
  /** 带加号的国际区号 */
  code: string
}

/** 默认国际区号 */
export const DEFAULT_PHONE_COUNTRY_CODE = '+86'

/** 常用国际区号，按使用频率排列；列表外的号码可以在号码框直接输入带加号的完整号码 */
export const PHONE_COUNTRY_CODES: readonly PhoneCountryCode[] = Object.freeze([
  { region: 'CN', code: '+86' },
  { region: 'HK', code: '+852' },
  { region: 'MO', code: '+853' },
  { region: 'TW', code: '+886' },
  { region: 'US', code: '+1' },
  { region: 'GB', code: '+44' },
  { region: 'JP', code: '+81' },
  { region: 'KR', code: '+82' },
  { region: 'SG', code: '+65' },
  { region: 'MY', code: '+60' },
  { region: 'TH', code: '+66' },
  { region: 'VN', code: '+84' },
  { region: 'ID', code: '+62' },
  { region: 'PH', code: '+63' },
  { region: 'IN', code: '+91' },
  { region: 'AU', code: '+61' },
  { region: 'NZ', code: '+64' },
  { region: 'DE', code: '+49' },
  { region: 'FR', code: '+33' },
  { region: 'AE', code: '+971' },
])

/** 号码中允许出现的分隔符：空格、短横线和括号 */
const PHONE_SEPARATOR = /[\s\-()]/g

/** 中国大陆手机号：1 开头的 11 位数字 */
const CN_MOBILE_PATTERN = /^1\d{10}$/

/** E.164 格式，与后端校验一致：加号后 7 到 15 位数字，首位不为 0 */
const E164_PATTERN = /^\+[1-9]\d{6,14}$/

/**
 * 把区号和号码拼成 E.164 格式
 * 号码以加号开头时视为完整号码，忽略所选区号；其他区号去掉号码开头的一个 0，那是国内长途前缀，列表中的地区都不保留它
 *
 * @param countryCode 带加号的国际区号
 * @param national 输入的号码
 * @returns 拼好的号码；号码为空时返回空字符串
 */
export function composePhone(countryCode: string, national: string): string {
  const digits = national.replace(PHONE_SEPARATOR, '')

  if (digits.length === 0)
    return ''
  if (digits.startsWith('+'))
    return digits
  if (countryCode === DEFAULT_PHONE_COUNTRY_CODE)
    return `${countryCode}${digits}`
  return `${countryCode}${digits.replace(/^0/, '')}`
}

/**
 * 判断区号和号码组成的手机号格式是否正确；中国大陆号码要求 11 位手机号，其他地区只校验 E.164 长度
 *
 * @param countryCode 带加号的国际区号
 * @param national 输入的号码
 * @returns 格式是否正确
 */
export function isValidPhone(countryCode: string, national: string): boolean {
  const digits = national.replace(PHONE_SEPARATOR, '')

  if (countryCode === DEFAULT_PHONE_COUNTRY_CODE && !digits.startsWith('+'))
    return CN_MOBILE_PATTERN.test(digits)
  return E164_PATTERN.test(composePhone(countryCode, digits))
}

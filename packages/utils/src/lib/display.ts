import { isPresent } from './value'

/** 界面展示空值时使用的占位符 */
export const EMPTY_VALUE_PLACEHOLDER = '-'

/** 同一行里并列的元信息之间的分隔符，如“Chrome · macOS”“已选 3 个文件 · 22.1 MB” */
export const DISPLAY_META_SEPARATOR = ' · '

/**
 * 用元信息分隔符连接多段文案，空值和空字符串不占位，避免出现多余的分隔符
 * @param parts 按显示顺序排列的各段文案
 * @returns 连接后的文案，各段都为空时返回空字符串
 */
export function joinDisplayParts(parts: readonly Nullish<string>[]): string {
  return parts
    .filter(part => part != null && part !== '')
    .join(DISPLAY_META_SEPARATOR)
}

/**
 * 展示日志和会话中的 IP 归属地，跳过缺失的地区或运营商
 * @param region 以竖线分隔的归属地原文
 * @returns 用界面分隔符连接的归属地，缺失时返回空串
 */
export function formatIpRegion(region: Nullish<string>): string {
  return joinDisplayParts(region?.split('|').map(part => part.trim()) ?? [])
}

/** 头像文字按名称长度分两种取法的分界字数 */
const AVATAR_SHORT_NAME_LENGTH = 3

/**
 * 用户展示名：按姓名、昵称、账号的顺序取第一个非空值
 * @param user 带姓名、昵称和账号的用户
 * @param user.realName 姓名
 * @param user.nickname 昵称
 * @param user.account 账号
 * @returns 展示名，三者都为空时为空字符串
 */
export function getUserDisplayName(user: Nullish<{ realName?: Nullish<string>, nickname?: Nullish<string>, account?: Nullish<string> }>): string {
  return [user?.realName, user?.nickname, user?.account].find(isPresent) ?? ''
}

/**
 * 生成头像文字，超过三个字取首字，否则取末两字；忽略空白，英文转大写
 *
 * @param name 用户或租户的展示名
 * @returns 头像文字，名称为空时为空值占位符
 */
export function getAvatarInitial(name: Nullish<string>): string {
  // 去掉全部空白后逐字拆开的名称，生僻字、表情这类代理对字符也只算一个字
  const chars = Array.from(name?.replace(/\s/g, '') ?? '')

  if (chars.length === 0) {
    return EMPTY_VALUE_PLACEHOLDER
  }

  const initial = chars.length > AVATAR_SHORT_NAME_LENGTH
    ? chars.slice(0, 1)
    : chars.slice(-2)

  return initial.join('').toUpperCase()
}

/**
 * 将空值转成统一占位符，其余值转成文本
 * @param value 待展示的可空文本或标量值
 */
export function toDisplayText(value: unknown): string {
  return value === undefined || value === null || value === ''
    ? EMPTY_VALUE_PLACEHOLDER
    : String(value)
}

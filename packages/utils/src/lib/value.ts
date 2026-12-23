import { isNotNil } from 'es-toolkit'

/**
 * 判断值是否不是 null、undefined 或空字符串
 * @param value 需要判断是否有效的标量输入
 */
export function isPresent<T>(value: T): value is Exclude<NonNullable<T>, ''> {
  return isNotNil(value) && value !== ''
}

/**
 * 判断输入是否为给定取值之一，用来把接口、路由或控件传来的值收窄成枚举或字面量联合类型
 * @param values 合法取值列表
 * @param value 需要收窄的未知输入
 * @returns 命中时为 true，此后 value 按列表元素类型使用
 */
export function isOneOf<T>(values: readonly T[], value: unknown): value is T {
  // 放宽为 unknown 元素后可以直接比较任意输入
  const candidates: readonly unknown[] = values

  return candidates.includes(value)
}

/**
 * 判断输入是否为 TS 枚举的成员值，用于收窄接口、路由或控件传来的值
 * 数字枚举会带上值到名称的反向映射，这里只取成员名对应的值，避免把成员名当成合法取值
 * @param enumObject TS 枚举对象
 * @param value 需要收窄的未知输入
 * @returns 命中时为 true，此后 value 按枚举类型使用
 */
export function isEnumValue<E extends Record<string, string | number>>(enumObject: E, value: unknown): value is E[keyof E] {
  return Object.keys(enumObject)
    .filter(key => Number.isNaN(Number(key)))
    .some(key => enumObject[key] === value)
}

/**
 * 将输入值转成文本，空值返回空字符串
 * @param value 需要转成控件文本的可空输入
 */
export function toInputString(value: unknown): string {
  return isNotNil(value)
    ? String(value)
    : ''
}

/**
 * 将可清空选择器的输入转成文本，空值表示未选择
 * @param value 可清空选择器的原始输入，空值表示未选择
 */
export function toOptionalInputString(value: unknown): string | undefined {
  return isNotNil(value)
    ? String(value)
    : undefined
}

/**
 * 将输入转成文本，空串视为未填写；默认先去掉首尾空白，适合提交或查询前整理
 * @param value 输入框或选择器回传的原始值
 * @param options 整理选项
 * @param options.trim 是否去掉首尾空白，默认去掉；输入过程中处理备注这类自由文本时传 false，否则刚打的空格会被去掉
 * @returns 整理后的文本，未填写时为 undefined
 */
export function toOptionalText(value: unknown, options: { trim?: boolean } = {}): string | undefined {
  const raw = isNotNil(value)
    ? String(value)
    : ''

  const text = (options.trim ?? true)
    ? raw.trim()
    : raw

  return text === ''
    ? undefined
    : text
}

/**
 * 与 toOptionalText 规则相同，未填写时为 null，用于字段类型为 Nullable 的草稿和提交值
 * @param value 输入框或选择器回传的原始值
 * @param options 整理选项
 * @param options.trim 是否去掉首尾空白，默认去掉；输入过程中处理备注这类自由文本时传 false，否则刚打的空格会被去掉
 * @returns 整理后的文本，未填写时为 null
 */
export function toNullableText(value: unknown, options: { trim?: boolean } = {}): Nullable<string> {
  return toOptionalText(value, options) ?? null
}

/**
 * 将输入解析为有限数字，无法解析时返回 null
 * @param value 需要解析为有限数值的原始输入
 */
export function toFiniteNumber(value: unknown): Nullable<number> {
  const parsed = typeof value === 'number'
    ? value
    : Number(value)

  return Number.isFinite(parsed)
    ? parsed
    : null
}

/**
 * 将数字输入框的值解析为有限数字，空输入或非法输入返回 null
 * @param value 数字输入框回传的字符串或数字，空字符串表示未填
 */
export function toNullableNumber(value: string | number): Nullable<number> {
  return typeof value === 'string' && value.trim().length === 0
    ? null
    : toFiniteNumber(value)
}

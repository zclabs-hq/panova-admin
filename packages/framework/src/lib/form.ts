import type { StatusSearchValue } from '@panova/framework/service/types'
import type { AnyFieldApi, StandardSchemaV1 } from '@tanstack/vue-form'
import type { MaybeRefOrGetter } from 'vue'
import { COMMON_STATUS } from '@panova/framework/enums'
import { t } from '@panova/framework/locales'
import { keyBy, mapValues } from 'es-toolkit'
import { nextTick, toValue } from 'vue'
import { z } from 'zod'

/** 通用启停状态的 Zod 字段，只允许 0（禁用）和 1（启用） */
export const commonStatusField = z.literal([COMMON_STATUS.DISABLED, COMMON_STATUS.ENABLED])

/** 邮件和短信验证码的位数，校验正则和输入框 maxlength 都按它生成 */
export const VERIFY_CODE_LENGTH = 6

/** 账号、手机号和邮箱的校验正则，用户与资料表单共用；手机号接受国内 11 位或带国际区号的 E.164 格式，用户验证手机号后联系方式会存成后者 */
export const VALIDATION_PATTERN = Object.freeze({
  ACCOUNT: /^\w{3,32}$/,
  PHONE: /^(?:1\d{10}|\+[1-9]\d{6,14})$/,
  EMAIL: /^\S[^\s@]*@\S[^\s.]*\.\S+$/,
  /** http 或 https 地址，不带空白、查询参数和片段，与后端系统设置的访问地址规则一致 */
  HTTP_URL: /^https?:\/\/[^\s?#]+$/,
  /** 主机名或 IPv4，小写，不带协议、端口和路径，与后端流程 HTTP 白名单的规则一致 */
  HOST: /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/,
  /** 邮件和短信验证码，位数见 {@link VERIFY_CODE_LENGTH} */
  VERIFY_CODE: new RegExp(`^\\d{${VERIFY_CODE_LENGTH}}$`),
})

/**
 * 必填文本的 Zod 规则：null、空串和只有空白都按未填写，提示统一为“必填”
 *
 * @returns 必填文本 schema，文案按调用时的语言生成
 */
export function requiredText() {
  return z.string({
    error: t('form.required'),
  }).trim().min(1, t('form.required'))
}

/**
 * 将响应式或按条件切换的 Standard Schema（如 Zod computed）包装为延迟读取的校验器
 * 仅在触发校验时读取当前 schema，无需用 watch 调用 form.update()
 *
 * @param schema 响应式校验 schema 或返回 schema 的取值函数
 * @returns 可直接传给 useForm validators 的标准校验对象
 */
export function toDynamicSchema<TInput, TOutput = TInput>(
  schema: MaybeRefOrGetter<StandardSchemaV1<TInput, TOutput>>,
): StandardSchemaV1<TInput, TOutput> {
  return {
    '~standard': {
      version: 1,
      vendor: 'zod',
      validate: value => toValue(schema)['~standard'].validate(value),
    },
  }
}

/**
 * 在列表中查找 `primaryFlag` 标记的主项；没有主项时退回第一项
 * @param list 带 `primaryFlag` 标记的列表
 * @returns 主项或第一项；空列表返回 null
 */
export function findPrimary<T extends { primaryFlag?: Nullish<number> }>(list: readonly T[]): Nullable<T> {
  return list.find(item => item.primaryFlag === COMMON_STATUS.ENABLED) ?? list[0] ?? null
}

/**
 * 响应式读取字段当前的 meta.errors，并将 Zod 错误转为文字
 *
 * @param field TanStack Vue Form 的字段实例
 * @returns 可直接渲染的错误文案列表，无错误时为空数组
 */
export function fieldErrors(field: AnyFieldApi): string[] {
  return field.state.meta.errors.flatMap((err) => {
    if (err == null)
      return []
    if (typeof err === 'string')
      return [err]
    if (typeof err === 'object' && 'message' in err && typeof err.message === 'string')
      return [err.message]
    return [
      t('form.invalid'),
    ]
  })
}

/**
 * 整理状态筛选下拉框的值：只保留停用（0）和启用（1）两个有效值
 * 供状态筛选控件的 onChange 使用，避免每个搜索区重复写这段判断
 * @param value 下拉框回传的任意值
 * @returns '0' 或 '1'；其他输入（null、布尔值或其他字符串）都视为不限状态，返回空字符串
 */
export function toStatusSearchValue(value: unknown): StatusSearchValue {
  const next = String(value ?? '')

  return next === '0' || next === '1'
    ? next
    : ''
}

/**
 * 把下拉框回传的值收窄为枚举查询值，供工具栏筛选使用
 * @param value 下拉框回传的任意值，先转成字符串再判断
 * @param guard 枚举的类型判断，如 isMessageStatus
 * @returns 命中枚举时返回该值，其他输入都视为不限，返回空字符串
 */
export function toEnumSearchValue<T extends string>(value: unknown, guard: (value: string) => value is T): T | '' {
  const next = String(value ?? '')

  return guard(next)
    ? next
    : ''
}

/**
 * 生成单字段搜索查询：只把关键字写入当前字段，其余可搜索字段置空，避免条件叠加
 * @param fields 全部可搜索字段名，必须列全，否则遗漏字段的旧条件不会被清掉
 * @param active 当前选中的搜索字段
 * @param keyword 搜索关键字，写入前会去掉首尾空白
 * @returns 覆盖全部可搜索字段的查询对象，仅 active 字段带关键字
 */
export function buildSingleFieldQuery<K extends string>(
  fields: readonly K[],
  active: K,
  keyword: string,
): Record<K, string> {
  const value = keyword.trim()

  return mapValues(keyBy(fields, field => field), field => field === active
    ? value
    : '')
}

/**
 * 只在失败提交后调用；查询限定在当前表单，输入和 blur 不会抢焦点
 * @param formId 需要定位首个错误控件的表单 DOM ID
 * @param options 聚焦配置
 * @param options.beforeFocus 聚焦前执行的回调，可先切换到校验失败的字段所在的页签
 */
export async function focusFirstInvalidField(
  formId: string,
  options?: { beforeFocus?: (control: HTMLElement) => void | Promise<void> },
): Promise<void> {
  await nextTick()

  const root = document.getElementById(formId)

  const control = root?.querySelector<HTMLElement>('input[aria-invalid="true"]:not(:disabled), textarea[aria-invalid="true"]:not(:disabled), button[aria-invalid="true"]:not(:disabled), select[aria-invalid="true"]:not(:disabled), [role="combobox"][aria-invalid="true"], [contenteditable="true"][aria-invalid="true"], [tabindex="-1"][aria-invalid="true"]')

  if (control && options?.beforeFocus) {
    await options.beforeFocus(control)
    await nextTick()
  }
  control?.focus()
}

/** 驱动配置项里生成初始值要用到的成员，文件存储和消息渠道的驱动字段都满足 */
export interface DriverConfigField {
  /** 配置键 */
  key: string
  /** 是否为密钥字段，密钥不回填默认值 */
  secret: boolean
  /** 驱动给出的默认值 */
  defaultValue: Nullable<string>
}

/**
 * 按驱动字段的默认值生成配置项；密钥字段始终从空值开始
 *
 * @param driver 选中的驱动，未选择时为 undefined
 * @returns 配置项初始值
 */
export function createDriverConfig(driver: { fields: readonly DriverConfigField[] } | undefined): Record<string, string> {
  return Object.fromEntries((driver?.fields ?? []).map(field => [
    field.key,
    field.secret
      ? ''
      : (field.defaultValue ?? ''),
  ]))
}

/**
 * 过滤驱动配置中的空白项；后端将普通配置视为未填写，已保存且未指定清除的密钥则保留原值
 *
 * @param config 表单中的驱动配置项
 * @returns 只含已填写项的驱动配置
 */
export function compactDriverConfig(config: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(config).filter(([, value]) => value.trim() !== ''))
}

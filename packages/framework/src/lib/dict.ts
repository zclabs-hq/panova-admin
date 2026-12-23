/**
 * 数据字典的徽标渲染、extra 字段的解析和表单转换
 * extra 以 JSON 保存颜色、图标和英文文案，字典项表单按键值条目编辑
 */

import type { VNode } from 'vue'
import { BADGE_BASE_CLASS, getToneStyle } from '@panova/ui/lib/tone'
import { isObject } from '@panova/utils/object'
import { toInputString } from '@panova/utils/value'
import { h } from 'vue'

/** 字典值，按文本匹配；类型与下拉选项值一致，表单里的数字和布尔值可以直接传入 */
export type DictValue = Nullish<string | number | boolean>

/** 渲染徽标要用到的字典读取方法，`useDict` 的返回值可直接传入 */
interface DictBadgeSource {
  label: (value: DictValue) => string
  extraValue: (value: DictValue, key: string) => string | undefined
}

/**
 * 渲染字典徽标，配色和图标按字典项的 `color` 取，文字是字典项名称
 * @param dict 字典读取方法
 * @param value 字典值
 * @param extraClass 追加类名，用于个别列的补充样式
 * @returns 徽标 span 虚拟节点
 */
export function renderDictBadge(dict: DictBadgeSource, value: DictValue, extraClass?: string): VNode {
  const style = getToneStyle(dict.extraValue(value, 'color'))

  return h('span', {
    class: [BADGE_BASE_CLASS, style.badge, extraClass],
  }, [
    ...(style.icon
      ? [
          h(style.icon, { 'class': 'status-indicator size-3', 'aria-hidden': true }),
        ]
      : []),
    dict.label(value),
  ])
}

/** `extra` 中只允许保存 JSON 基础类型，不允许嵌套对象或数组 */
type DictExtraPrimitive = Nullable<string | number | boolean>

/** `extra` 解析后的键值记录 */
export type DictExtraRecord = Record<string, DictExtraPrimitive>

/** 表单中可编辑的扩展字段；键和值都转成字符串，方便输入 */
export interface DictExtraEntry {
  key: string
  value: string
}

/**
 * 字典项 `extra` 中有读取方的键，也是字典项表单里扩展键下拉的选项
 * `en-US`、`description-en-US` 是英文的名称和说明，`color` 是配色，`icon` 是状态或栏目图标；
 * 中文直接写在字典项的 `label`、`description` 里，不再写进 `extra`
 */
export const DICT_EXTRA_KEYS: readonly string[] = Object.freeze([
  'en-US',
  'description-en-US',
  'color',
  'icon',
])

/** 一种界面语言读取名称和说明时使用的 `extra` 键 */
interface DictLocaleExtraKeys {
  label?: string
  description?: string
}

/**
 * 各界面语言读取名称和说明时使用的 `extra` 键；没有键的语言直接用字典项的 `label`、`description`
 * 按 vue-i18n 给出的语言字符串查找，`satisfies` 保证每种界面语言都有一项
 */
export const DICT_LOCALE_KEYS: Readonly<Partial<Record<string, DictLocaleExtraKeys>>> = Object.freeze({
  'zh-CN': {},
  'en-US': { label: 'en-US', description: 'description-en-US' },
} satisfies Record<App.AppLocale, DictLocaleExtraKeys>)

/**
 * 判断一组键值能否保存进 `extra`
 * @param entry 解析出的键值
 * @returns 键非空且值是 JSON 基础类型时返回 true；嵌套对象和数组一律排除
 */
function isDictExtraField(entry: [string, unknown]): entry is [string, DictExtraPrimitive] {
  const [key, value] = entry

  return key.length > 0
    && (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
}

/**
 * 将 `extra` 的 JSON 字符串解析成键值记录
 * @param raw 字典项的 `extra` 原始 JSON 字符串，允许为空
 * @returns 只含 JSON 基础类型的键值记录；无法解析或不是对象时返回空对象，不抛出异常
 */
export function parseDictExtra(raw?: Nullable<string>): DictExtraRecord {
  if (!raw) {
    return {}
  }

  try {
    const parsed: unknown = JSON.parse(raw)

    // 数组和其他类型按没有扩展字段处理，对象里的嵌套值同样丢弃
    return isObject(parsed)
      ? Object.fromEntries(Object.entries(parsed).filter(isDictExtraField))
      : {}
  }
  catch {
    return {}
  }
}

/**
 * 从 `extra` 中读取非空文本
 * @param extra 解析后的键值记录
 * @param key 扩展键；不传时直接返回 undefined，方便调用方传入可能缺失的键
 * @returns 非空文本；键未提供、未配置或为空时返回 undefined
 */
export function readDictExtraText(extra: DictExtraRecord, key?: string): string | undefined {
  const value = key ? extra[key] : undefined

  return value == null || value === ''
    ? undefined
    : String(value)
}

/**
 * 将 `extra` 键值记录转换成表单可编辑的条目数组
 * @param record 解析后的 `extra` 键值记录
 * @returns 键值都已转成字符串的条目数组；只包含 JSON 已有的键，不预填空行
 */
export function toDictExtraEntries(record: DictExtraRecord): DictExtraEntry[] {
  return Object.entries(record).map(([key, value]) => ({
    key,
    value: toInputString(value),
  }))
}

/**
 * 把表单条目数组转回 `extra` 的 JSON 字符串
 * @param entries 表单中编辑的扩展条目，键值会先去掉首尾空白
 * @returns 序列化后的 JSON 字符串；空键或空值会被忽略，没有有效条目时返回空字符串
 */
export function stringifyDictExtraEntries(entries: DictExtraEntry[]): string {
  const fields = entries
    .map(entry => [
      entry.key.trim(),
      entry.value.trim(),
    ])
    .filter(([key, value]) => key.length > 0 && value.length > 0)

  return fields.length > 0
    ? JSON.stringify(Object.fromEntries(fields))
    : ''
}

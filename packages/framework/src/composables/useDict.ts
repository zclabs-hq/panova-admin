import type { DictExtraRecord, DictValue } from '@panova/framework/lib/dict'
import type { DictOption } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { ToneStyle } from '@panova/ui/lib/tone'
import { DICT_LOCALE_KEYS, parseDictExtra, readDictExtraText } from '@panova/framework/lib/dict'
import { useDictStore } from '@panova/framework/stores/dict'
import { getToneStyle } from '@panova/ui/lib/tone'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** 按当前语言解析好的字典项，extra 只解析一次，名称、说明和颜色都从这里取 */
interface DictEntry {
  value: string
  label: string
  description: string
  disabled: boolean
  extra: DictExtraRecord
}

/**
 * 把字典项转成下拉选项
 * @param entry 解析好的字典项
 * @returns 下拉选项
 */
function toSelectOption(entry: DictEntry): SelectOption {
  return {
    value: entry.value,
    label: entry.label,
    disabled: entry.disabled,
  }
}

/**
 * 读取一个字典：下拉选项，以及按值取名称、说明、颜色和扩展字段
 *
 * 名称和说明按当前界面语言取，切换语言后自动更新；选项顺序就是字典项的排序
 *
 * @param code 字典编码；只用 optionsOf 读取运行时才确定的字典时可以不传
 * @returns 下拉选项与按值取值的方法
 */
export function useDict(code = '') {
  /** 全站字典缓存，登录后按当前身份加载 */
  const dictStore = useDictStore()

  const { locale } = useI18n()

  /** 当前语言读取名称和说明时用的 extra 键 */
  const localeKeys = computed(() => DICT_LOCALE_KEYS[locale.value] ?? {})

  /**
   * 按当前语言解析字典项
   * @param option 缓存中的字典项
   * @returns 解析好的字典项
   */
  function toEntry(option: DictOption): DictEntry {
    // 1. extra 是 JSON 字符串，解析一次后供名称、说明和颜色共用
    const extraRecord = parseDictExtra(option.extra)

    // 2. 当前语言在 extra 中配置了名称或说明时优先使用，否则用字典项本身的字段
    return {
      value: option.value,
      label: readDictExtraText(extraRecord, localeKeys.value.label) ?? option.label,
      description: readDictExtraText(extraRecord, localeKeys.value.description) ?? option.description ?? '',
      disabled: option.disabled ?? false,
      extra: extraRecord,
    }
  }

  /** 当前字典的全部字典项，按字典项排序 */
  const entries = computed(() => dictStore.getByCode(code).map(toEntry))

  /** 按值索引的字典项，按值取名称和颜色时直接查表 */
  const entryMap = computed(() => new Map(entries.value.map(entry => [entry.value, entry])))

  /** 当前字典的下拉选项 */
  const options = computed(() => entries.value.map(toSelectOption))

  /**
   * 读取另一个字典的下拉选项，用于字典编码在运行时才确定的控件，例如表格筛选和条件字段
   * @param dictCode 字典编码
   * @returns 下拉选项
   */
  function optionsOf(dictCode: string): SelectOption[] {
    return dictStore.getByCode(dictCode).map(option => toSelectOption(toEntry(option)))
  }

  /**
   * 按值查找字典项
   * @param value 字典值
   * @returns 字典项；值为空或字典中没有该值时返回 undefined
   */
  function find(value: DictValue): DictEntry | undefined {
    return isPresent(value)
      ? entryMap.value.get(String(value))
      : undefined
  }

  /**
   * 按值取名称
   *
   * 字典中没有该值时优先显示 fallback，否则显示原值，不把未知值显示成某个已有选项；值为空时显示占位符
   *
   * @param value 字典值
   * @param fallback 字典中没有该值时的替代文案
   * @returns 当前语言的名称
   */
  function label(value: DictValue, fallback?: string): string {
    const entry = find(value)

    if (entry) {
      return entry.label
    }

    if (fallback) {
      return fallback
    }

    return isPresent(value)
      ? String(value)
      : EMPTY_VALUE_PLACEHOLDER
  }

  /**
   * 按值取说明
   * @param value 字典值
   * @returns 当前语言的说明；没有配置或字典中没有该值时返回空字符串
   */
  function description(value: DictValue): string {
    return find(value)?.description ?? ''
  }

  /**
   * 按值读取全部扩展字段，用于读取颜色、图标之外的业务配置，例如公告栏目的推荐设置
   * @param value 字典值
   * @returns 解析后的扩展字段；字典中没有该值时返回空对象
   */
  function extra(value: DictValue): DictExtraRecord {
    return find(value)?.extra ?? {}
  }

  /**
   * 按值读取一个扩展字段的文本
   * @param value 字典值
   * @param key 扩展键，例如 color、icon
   * @returns 扩展字段文本；字典中没有该值或没有配置时返回 undefined
   */
  function extraValue(value: DictValue, key: string): string | undefined {
    return readDictExtraText(extra(value), key)
  }

  /**
   * 按值取色调样式
   * @param value 字典值
   * @returns 该值 color 对应的色调样式；没有配置颜色时为 muted
   */
  function toneOf(value: DictValue): ToneStyle {
    return getToneStyle(extraValue(value, 'color'))
  }

  /**
   * 按值取徽标配色类名
   * @param value 字典值
   * @returns 徽标类名；没有配置颜色时为默认灰色
   */
  function colorClass(value: DictValue): string {
    return toneOf(value).badge
  }

  /**
   * 按值取文字颜色类名，用于不带底色的状态文字
   * @param value 字典值
   * @returns 文字颜色类名；没有配置颜色时为次要文字色
   */
  function textClass(value: DictValue): string {
    return toneOf(value).text
  }

  /**
   * 按值取状态圆点的背景类名
   * @param value 字典值
   * @returns 圆点类名；没有配置颜色时为次要文字色
   */
  function dotClass(value: DictValue): string {
    return toneOf(value).dot
  }

  return {
    options,
    optionsOf,
    label,
    description,
    extra,
    extraValue,
    colorClass,
    textClass,
    dotClass,
  }
}

export type UseDictReturn = ReturnType<typeof useDict>

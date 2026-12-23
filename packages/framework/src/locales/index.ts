import type { PluginLocaleLoader } from '@panova/kit'
import type { LocaleCoreMessages } from './langs/zh-CN'
import { STORAGE_KEY } from '@panova/framework/constants'
import { storage } from '@panova/framework/lib/storage'
import { getPluginLocaleLoaders } from '@panova/kit'
import { watch } from 'vue'
import { createI18n } from 'vue-i18n'
import { z } from 'zod'

type CoreCommonEntityMessages = LocaleCoreMessages['common']['entity']

type CoreCommonEntityBatchMessages = LocaleCoreMessages['common']['entityBatch']

type CoreCommonMessages = LocaleCoreMessages['common']

type CoreNotificationMessages = LocaleCoreMessages['notification']

type CoreRouteSystemMessages = LocaleCoreMessages['route']['system']

type CoreRouteMessages = LocaleCoreMessages['route']

type CoreMenuButtonMessages = LocaleCoreMessages['menuButton']

type CorePageMessageMessages = LocaleCoreMessages['page']['message']

type CorePageProfileMessages = LocaleCoreMessages['page']['profile']

type CorePageSystemSettingMessages = LocaleCoreMessages['page']['system']['setting']

type CorePageSystemSettingPanelsMessages = CorePageSystemSettingMessages['panels']

type CorePageSystemSettingMetaMessages = CorePageSystemSettingMessages['meta']

type CorePageSystemSettingMetaGroupMessages = CorePageSystemSettingMetaMessages['group']

type CorePageSystemSettingMetaFieldMessages = CorePageSystemSettingMetaMessages['field']

type CorePageSystemSettingMetaFieldDescMessages = CorePageSystemSettingMetaMessages['fieldDesc']

type CorePageSystemMessages = LocaleCoreMessages['page']['system']

type CorePageMessages = LocaleCoreMessages['page']

/** `common.entity` 开放语言结构，供插件扩展业务实体名词 */
export interface LocaleCommonEntitySchema extends CoreCommonEntityMessages {}

/** `common.entityBatch` 开放语言结构，供插件扩展批量实体名词 */
export interface LocaleCommonEntityBatchSchema extends CoreCommonEntityBatchMessages {}

/** `common` 开放语言结构 */
export interface LocaleCommonSchema extends CoreCommonMessages {
  entity: LocaleCommonEntitySchema
  entityBatch: LocaleCommonEntityBatchSchema
}

/** `notification` 开放语言结构，供插件扩展通知中心页签文案 */
export interface LocaleNotificationSchema extends CoreNotificationMessages {}

/** `route.system` 开放语言结构，供系统管理子插件扩展路由标题 */
export interface LocaleRouteSystemSchema extends CoreRouteSystemMessages {}

/** `route` 开放语言结构，供插件扩展路由与菜单标题 */
export interface LocaleRouteSchema extends CoreRouteMessages {
  system: LocaleRouteSystemSchema
}

/** `menuButton` 开放语言结构，供插件扩展按钮权限名称 */
export interface LocaleMenuButtonSchema extends CoreMenuButtonMessages {}

/** `page.message` 开放语言结构，供插件扩展我的消息扩展页签文案 */
export interface LocalePageMessageSchema extends CorePageMessageMessages {}

/** `page.profile` 开放语言结构，供插件扩展个人中心扩展区域文案 */
export interface LocalePageProfileSchema extends CorePageProfileMessages {}

/** `page.system.setting.panels` 开放语言结构，供插件扩展系统设置面板文案 */
export interface LocalePageSystemSettingPanelsSchema extends CorePageSystemSettingPanelsMessages {}

/** `page.system.setting.meta.group` 开放语言结构，供插件扩展设置组标题文案 */
export interface LocalePageSystemSettingMetaGroupSchema extends CorePageSystemSettingMetaGroupMessages {}

/** `page.system.setting.meta.field` 开放语言结构，供插件扩展设置字段标题文案 */
export interface LocalePageSystemSettingMetaFieldSchema extends CorePageSystemSettingMetaFieldMessages {}

/** `page.system.setting.meta.fieldDesc` 开放语言结构，供插件扩展设置字段说明文案 */
export interface LocalePageSystemSettingMetaFieldDescSchema extends CorePageSystemSettingMetaFieldDescMessages {}

/** `page.system.setting.meta` 开放语言结构 */
export interface LocalePageSystemSettingMetaSchema extends CorePageSystemSettingMetaMessages {
  group: LocalePageSystemSettingMetaGroupSchema
  field: LocalePageSystemSettingMetaFieldSchema
  fieldDesc: LocalePageSystemSettingMetaFieldDescSchema
}

/** `page.system.setting` 开放语言结构 */
export interface LocalePageSystemSettingSchema extends CorePageSystemSettingMessages {
  panels: LocalePageSystemSettingPanelsSchema
  meta: LocalePageSystemSettingMetaSchema
}

/** `page.system` 开放语言结构，供系统管理子插件扩展页面文案 */
export interface LocalePageSystemSchema extends CorePageSystemMessages {
  setting: LocalePageSystemSettingSchema
}

/** `page` 开放语言结构，供插件扩展独立业务模块页面文案 */
export interface LocalePageSchema extends CorePageMessages {
  message: LocalePageMessageSchema
  profile: LocalePageProfileSchema
  system: LocalePageSystemSchema
}

/** 全站文案的类型，包含框架文案和插件声明的扩展字段 */
export interface LocaleSchema extends LocaleCoreMessages {
  common: LocaleCommonSchema
  notification: LocaleNotificationSchema
  route: LocaleRouteSchema
  menuButton: LocaleMenuButtonSchema
  page: LocalePageSchema
}

/** 项目文案结构别名 */
export type I18nSchema = LocaleSchema

/**
 * i18n 的 `t` 函数类型：传入一个文案 key（比如 `common.delete`），
 * 返回当前语言下的文字（比如"删除"）；第二个参数用来填带占位符的文案
 */
export type I18nFn = (key: string, named?: Record<string, unknown>) => string

/** 默认语言编码 */
export const DEFAULT_LOCALE: App.AppLocale = STORAGE_KEY.LOCALE.fallback

/** 可用语言选项，供语言切换菜单遍历；语言名随界面语言翻译，如中文界面显示“英文”、英文界面显示“Simplified Chinese” */
export const LOCALE_OPTIONS: readonly { value: App.AppLocale, labelKey: string }[] = Object.freeze([
  { value: 'zh-CN', labelKey: 'locale.zhCN' },
  { value: 'en-US', labelKey: 'locale.enUS' },
])

/** 平台支持的标准语言编码列表，中文优先 */
export const SUPPORTED_LOCALES: readonly App.AppLocale[] = Object.freeze(
  LOCALE_OPTIONS.map(option => option.value),
)

/** 文档与模板语言的简短标签文案键（如“中 / EN”） */
const SHORT_LOCALE_LABEL_KEYS: Readonly<Record<string, string>> = Object.freeze({
  'zh-CN': 'locale.short.zhCN',
  'en-US': 'locale.short.enUS',
})

/** 文档与模板语言的完整标签文案键（如“中文 / English”） */
const DOCUMENT_LOCALE_LABEL_KEYS: Readonly<Record<string, string>> = Object.freeze({
  'zh-CN': 'locale.document.zhCN',
  'en-US': 'locale.document.enUS',
})

/**
 * 保留受支持的语言编码，未知或空值回退到指定默认语言
 *
 * @param locale 候选语言编码
 * @param fallback 未匹配时使用的语言编码，默认使用平台语言
 * @returns 规范化后的语言编码
 */
export function normalizeLocale(
  locale?: Nullable<string>,
  fallback: App.AppLocale = DEFAULT_LOCALE,
): App.AppLocale {
  return SUPPORTED_LOCALES.find(item => item === locale) ?? fallback
}

/**
 * 比较两个语言编码的展示顺序，受支持语言按预设顺序优先，其余按字母序排在后面
 *
 * @param left 左侧语言编码
 * @param right 右侧语言编码
 * @returns 比较顺序值
 */
export function compareLocales(left: string, right: string): number {
  const leftIndex = SUPPORTED_LOCALES.findIndex(item => item === left)

  const rightIndex = SUPPORTED_LOCALES.findIndex(item => item === right)

  if (leftIndex !== -1 && rightIndex !== -1) {
    return leftIndex - rightIndex
  }
  if (leftIndex !== -1) {
    return -1
  }
  if (rightIndex !== -1) {
    return 1
  }
  return left.localeCompare(right)
}

/**
 * 去重并按预设语言顺序排列，未在预设列表中的语言按字母序排在后面
 *
 * @param locales 语言编码集合
 * @returns 排序后的语言编码列表
 */
export function sortLocales(locales: Iterable<string>): string[] {
  return Array.from(new Set(locales)).toSorted(compareLocales)
}

/**
 * 依次尝试首选语言、当前界面语言和平台默认语言
 *
 * @param locales 可选语言列表
 * @param preferredLocale 调用方指定的首选语言
 * @param uiLocale 当前界面语言
 * @returns 选中的语言编码
 */
export function pickPreferredLocale(
  locales: readonly string[],
  preferredLocale?: Nullable<string>,
  uiLocale?: Nullable<string>,
): string {
  if (preferredLocale && locales.includes(preferredLocale)) {
    return preferredLocale
  }
  if (uiLocale && locales.includes(uiLocale)) {
    return uiLocale
  }
  if (locales.includes(DEFAULT_LOCALE)) {
    return DEFAULT_LOCALE
  }
  return locales[0] ?? uiLocale ?? DEFAULT_LOCALE
}

/**
 * 按 `locale` 选择记录，优先使用当前界面语言，其次是默认语言，最后取第一条
 *
 * @param entries 含语言字段的记录列表
 * @param uiLocale 当前界面语言
 * @returns 优先展示的记录，空列表返回 undefined
 */
export function pickLocaleEntry<T extends { locale: string }>(
  entries: readonly T[],
  uiLocale: string,
): T | undefined {
  return entries.find(entry => entry.locale === uiLocale)
    ?? entries.find(entry => entry.locale === DEFAULT_LOCALE)
    ?? entries[0]
}

/**
 * 将文档或模板语言编码转为本地化显示名称，未知编码保留原值
 *
 * @param locale 语言编码
 * @param translate 翻译函数
 * @param style 显示风格，`full` 为完整名称，`short` 为简短标识
 * @returns 本地化语言名称，空值返回空字符串
 */
export function formatLocaleLabel(
  locale: Nullable<string> | undefined,
  translate: I18nFn,
  style: 'short' | 'full' = 'full',
): string {
  if (!locale) {
    return ''
  }

  const keyMap = style === 'short'
    ? SHORT_LOCALE_LABEL_KEYS
    : DOCUMENT_LOCALE_LABEL_KEYS

  const key = keyMap[locale]

  return key
    ? translate(key)
    : locale
}

/** 登录前首屏优先使用浏览器上次选择的语言，无缓存或解析失败时回退默认语言 */
export const INITIAL_LOCALE: App.AppLocale = storage.local.get(STORAGE_KEY.LOCALE)

/**
 * 保存浏览器当前语言，供刷新和下次进入登录页时恢复
 * @param locale 用户选择的界面语言
 */
export function persistLocale(locale: App.AppLocale) {
  storage.local.set(STORAGE_KEY.LOCALE, locale)
}

/** 每种语言的框架文案单独打包，按需加载 */
const LOCALE_LOADERS: Record<App.AppLocale, () => Promise<{ default: LocaleCoreMessages }>> = {
  'zh-CN': () => import('./langs/zh-CN'),
  'en-US': () => import('./langs/en-US'),
}

/** 全局国际化实例，登录前从浏览器偏好恢复语言；文案由 `loadLocaleMessages` 按需写入 */
const i18n = createI18n({
  legacy: false,
  locale: INITIAL_LOCALE,
  debug: import.meta.env.DEV,
  fallbackLocale: STORAGE_KEY.LOCALE.fallback,
  messages: {},
})

// 没有单独指定提示的表单校验也跟随界面语言，显式设置的业务提示优先
watch(i18n.global.locale, (locale) => {
  z.config(locale === 'zh-CN'
    ? z.locales.zhCN()
    : z.locales.en())
}, { immediate: true, flush: 'sync' })

/** 已加载框架文案的语言 */
const loadedBaseLocales = new Set<App.AppLocale>()

/** 同一种语言的并发请求共用一个加载任务 */
const inFlightBaseLocales = new Map<App.AppLocale, Promise<void>>()

/** 按语言记录已经合并文案的插件加载器 */
const appliedPluginLoaders = new Map<App.AppLocale, Set<PluginLocaleLoader>>()

/** 按语言和插件加载器查找尚未完成的任务 */
const inFlightPluginLoaders = new Map<App.AppLocale, Map<PluginLocaleLoader, Promise<void>>>()

export default i18n

/**
 * 加载指定语言的框架文案，并发调用共用同一个请求
 *
 * @param locale 要加载的界面语言
 */
async function ensureBaseLocaleMessages(locale: App.AppLocale): Promise<void> {
  // 1. 已加载时直接返回，正在加载时等待同一个请求
  if (loadedBaseLocales.has(locale))
    return

  const existing = inFlightBaseLocales.get(locale)

  if (existing) {
    await existing
    return
  }

  // 2. 合并文案成功后记为已加载，请求结束后移除任务记录
  const task = LOCALE_LOADERS[locale]()
    .then(({ default: messages }) => {
      i18n.global.mergeLocaleMessage(locale, messages)
      loadedBaseLocales.add(locale)
    })
    .finally(() => {
      inFlightBaseLocales.delete(locale)
    })

  inFlightBaseLocales.set(locale, task)
  await task
}

/**
 * 合并单个插件的语言包，加载失败的插件会在下次调用时重试
 *
 * @param locale 目标语言
 * @param loader 插件语言包加载器
 * @returns 本次加载任务的 Promise（单个插件失败时不阻断其他插件）
 */
function ensurePluginLocaleMessages(locale: App.AppLocale, loader: PluginLocaleLoader): Promise<void> {
  // 1. 同一插件正在加载这门语言时，共用已有请求
  const existing = inFlightPluginLoaders.get(locale)?.get(loader)

  if (existing)
    return existing

  let inFlightMap = inFlightPluginLoaders.get(locale)

  if (!inFlightMap) {
    inFlightMap = new Map<PluginLocaleLoader, Promise<void>>()
    inFlightPluginLoaders.set(locale, inFlightMap)
  }

  // 2. 合并成功后记录加载器，失败时记录警告，供下次重试
  const task = loader()
    .then((loadedModule) => {
      i18n.global.mergeLocaleMessage(locale, loadedModule.default)

      const applied = appliedPluginLoaders.get(locale) ?? new Set<PluginLocaleLoader>()

      applied.add(loader)
      appliedPluginLoaders.set(locale, applied)
    })
    .catch((error: unknown) => {
      console.warn(`[国际化] 插件语言包加载失败：${locale}`, error)
    })
    .finally(() => {
      const currentMap = inFlightPluginLoaders.get(locale)

      currentMap?.delete(loader)
      if (currentMap?.size === 0)
        inFlightPluginLoaders.delete(locale)
    })

  inFlightMap.set(loader, task)
  return task
}

/**
 * 应用启动和切换语言时调用，先加载框架文案，再补充尚未加载的插件文案
 *
 * @param locale 要使用的界面语言
 */
export async function loadLocaleMessages(locale: App.AppLocale): Promise<void> {
  // 1. 先合并框架文案，供插件补充
  await ensureBaseLocaleMessages(locale)

  // 2. 筛选尚未合入的插件语言包加载器并并发加载
  const pluginLoaders = getPluginLocaleLoaders(locale)

  const applied = appliedPluginLoaders.get(locale)

  const pendingLoaders = pluginLoaders.filter(loader => !applied?.has(loader))

  if (pendingLoaders.length === 0)
    return

  await Promise.all(pendingLoaders.map(loader => ensurePluginLocaleMessages(locale, loader)))
}

/**
 * 在组件外调用 `t()` 的快捷方式
 *
 * 组件内请使用 `useI18n()`，这样切换语言时页面会自动更新
 * 此导出只给 stores / router / service / lib 等不在 SFC 的 TS 文件
 */
export const t = i18n.global.t

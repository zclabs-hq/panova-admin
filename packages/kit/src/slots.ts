import type {
  PanovaPlugin,
  PluginSlotDefinition,
  PluginStructuredSlotMap,
  PluginUiSlotDefinition,
} from './types'
import { shallowRef } from 'vue'
import { isPluginActive } from './plugins'

/** 带所属插件信息的扩展定义，宿主内置槽位省略 `plugin` */
interface RegisteredDefinition<T> {
  /** 扩展定义 */
  definition: T
  /** 提供该定义的插件，宿主内置槽位为空 */
  plugin?: PanovaPlugin
}

/** 结构化槽位存储映射 */
type StructuredSlotStore = Record<string, RegisteredDefinition<unknown>[]>

/** 插件注册的 UI 扩展槽 */
const uiSlots = shallowRef<RegisteredDefinition<PluginUiSlotDefinition>[]>([])

/** 插件注册的结构化槽位，按槽位名分类存放 */
const structuredSlots = shallowRef<StructuredSlotStore>({})

/** 当前宿主传入的权限判断函数，缺省时放行 */
let slotPermissionChecker: ((permission: string | string[]) => boolean) | undefined

/**
 * 配置扩展槽权限判断函数
 *
 * @param checker 宿主权限判断函数
 */
export function setSlotPermissionChecker(checker?: (permission: string | string[]) => boolean): void {
  slotPermissionChecker = checker
}

/**
 * 校验插槽是否具备展示权限
 *
 * @param permission 所需权限码
 * @returns 未声明权限或未配置检查函数时允许显示，否则使用宿主的权限检查结果
 */
export function hasPluginSlotPermission(permission?: string | string[]): boolean {
  if (!permission || !slotPermissionChecker)
    return true

  return slotPermissionChecker(permission)
}

/**
 * 判断一条已注册槽位记录当前是否可用：插件槽位校验插件启用状态，宿主内置槽位始终可用
 *
 * @param record 已注册槽位记录
 * @returns 可用时返回 true
 */
function isRegisteredSlotActive(record: RegisteredDefinition<unknown>): boolean {
  return record.plugin
    ? isPluginActive(record.plugin)
    : true
}

/**
 * 写入或覆盖 UI 扩展槽记录（同一槽位内按 key 去重）
 *
 * @param list 当前 UI 扩展槽列表
 * @param definition 槽位定义
 * @param plugin 所属插件，宿主内置槽位可省略
 * @returns 更新后的列表
 */
function upsertUiSlot(
  list: RegisteredDefinition<PluginUiSlotDefinition>[],
  definition: PluginUiSlotDefinition,
  plugin?: PanovaPlugin,
): RegisteredDefinition<PluginUiSlotDefinition>[] {
  const remaining = list.filter(
    record => !(record.definition.slot === definition.slot && record.definition.key === definition.key),
  )

  return [
    ...remaining,
    { definition, plugin },
  ]
}

/**
 * 判断已注册结构化槽位是否具有相同 key
 *
 * @param record 已注册槽位记录
 * @param slotKey 目标 key
 * @returns 具有相同 key 时返回 true
 */
function hasSameStructuredSlotKey(record: RegisteredDefinition<unknown>, slotKey: unknown): boolean {
  const current = record.definition

  return typeof current === 'object'
    && current !== null
    && 'key' in current
    && current.key === slotKey
}

/**
 * 写入或覆盖结构化槽位记录（同一槽位下存在 key 时去重覆盖）
 *
 * @param store 结构化槽位工作副本
 * @param slot 槽位定义
 * @param plugin 所属插件，宿主内置槽位可省略
 */
function upsertStructuredSlot(store: StructuredSlotStore, slot: PluginSlotDefinition, plugin?: PanovaPlugin): void {
  const slotKey = 'key' in slot
    ? slot.key
    : undefined

  const existing = store[slot.slot] ?? []

  const remaining = slotKey === undefined
    ? existing
    : existing.filter(record => !hasSameStructuredSlotKey(record, slotKey))

  store[slot.slot] = [
    ...remaining,
    { definition: slot, plugin },
  ]
}

/**
 * 批量合并宿主内置槽位与多个新安装插件声明的 UI 与结构化槽位
 *
 * @param plugins 本次新安装的插件列表
 * @param hostSlots 宿主内置槽位列表，不进入已安装插件列表
 */
export function registerPluginSlots(
  plugins: readonly PanovaPlugin[],
  hostSlots: readonly PluginSlotDefinition[] = [],
): void {
  const entries: { slot: PluginSlotDefinition, plugin?: PanovaPlugin }[] = [
    ...hostSlots.map(slot => ({ slot })),
    ...plugins.flatMap(plugin => (plugin.slots ?? []).map(slot => ({ plugin, slot }))),
  ]

  if (entries.length === 0)
    return

  // 1. 分别合并两类插槽，同一插槽内替换相同 key 的定义，未设置 key 的定义依次追加
  let nextUiSlots = [...uiSlots.value]

  const nextStructuredSlots: StructuredSlotStore = { ...structuredSlots.value }

  for (const { plugin, slot } of entries) {
    if ('component' in slot)
      nextUiSlots = upsertUiSlot(nextUiSlots, slot, plugin)
    else
      upsertStructuredSlot(nextStructuredSlots, slot, plugin)
  }

  // 2. 全部合并后更新两个列表，使用插槽的组件随之刷新
  uiSlots.value = nextUiSlots
  structuredSlots.value = nextStructuredSlots
}

/**
 * 从已启用插件中选出符合 `when` 条件的 UI 插槽，按 `order` 升序排列
 *
 * @param slot 扩展槽名称
 * @param slotProps 传给 `when` 判断的业务参数
 * @returns 过滤并排序后的定义列表
 */
export function getSlotDefinitions(
  slot: string,
  slotProps: Record<string, unknown> = {},
): PluginUiSlotDefinition[] {
  return uiSlots.value
    .filter(isRegisteredSlotActive)
    .map(record => record.definition)
    .filter(definition => definition.slot === slot && (definition.when?.(slotProps) ?? true))
    .toSorted((left, right) => (left.order ?? 0) - (right.order ?? 0))
}

/**
 * 判断一条结构化槽位记录是否属于指定槽位
 *
 * @param slot 目标槽位名称
 * @param record 已注册的槽位记录
 * @returns 定义中的 slot 与目标槽位同名时返回 true
 */
function isMatchingStructuredSlot<TSlot extends keyof PluginStructuredSlotMap>(
  slot: TSlot,
  record: RegisteredDefinition<unknown>,
): record is RegisteredDefinition<PluginStructuredSlotMap[TSlot]> {
  return typeof record.definition === 'object'
    && record.definition !== null
    && 'slot' in record.definition
    && record.definition.slot === slot
}

/**
 * 读取扩展定义上的展示排序权重
 *
 * @param definition 扩展定义对象
 * @returns 排序值，未设置时返回 0
 */
function readSlotOrder(definition: unknown): number {
  if (typeof definition !== 'object' || definition === null || !('order' in definition))
    return 0

  return typeof definition.order === 'number'
    ? definition.order
    : 0
}

/**
 * 获取指定结构化槽位已启用并按 `order` 排序后的定义列表
 *
 * @param slot 结构化槽位名称，如 `notification:tab`、`setting:panel`
 * @returns 排序后的槽位定义列表
 */
export function getStructuredSlotDefinitions<TSlot extends keyof PluginStructuredSlotMap>(
  slot: TSlot,
): PluginStructuredSlotMap[TSlot][] {
  const list = structuredSlots.value[String(slot)] ?? []

  return list
    .filter((record): record is RegisteredDefinition<PluginStructuredSlotMap[TSlot]> =>
      isMatchingStructuredSlot(slot, record) && isRegisteredSlotActive(record),
    )
    .map(record => record.definition)
    .toSorted((left, right) => readSlotOrder(left) - readSlotOrder(right))
}

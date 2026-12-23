import type { ComputedRef } from 'vue'
import type { PanovaPlugin, PluginCapabilityMap } from './types'
import { computed, shallowRef } from 'vue'
import { isPluginActive } from './plugins'

/** 已注册的能力及所属插件，读取时按插件启用状态自动生效或失效 */
interface RegisteredCapability<TKey extends keyof PluginCapabilityMap = keyof PluginCapabilityMap> {
  /** 能力实现 */
  capability: PluginCapabilityMap[TKey]
  /** 提供该能力的插件 */
  plugin: PanovaPlugin
}

/** 能力存储映射 */
type RegisteredCapabilityMap = {
  [TKey in keyof PluginCapabilityMap]?: RegisteredCapability<TKey>
}

/** 插件注册的跨插件能力表 */
const capabilityStore = shallowRef<RegisteredCapabilityMap>({})

/**
 * 批量注册多个插件对外提供的能力实现
 *
 * @param plugins 本次新安装的插件列表
 */
export function registerPluginCapabilities(plugins: readonly PanovaPlugin[]): void {
  const entries = plugins.flatMap(plugin =>
    Object.entries(plugin.capabilities ?? {})
      .filter(([, capability]) => capability !== undefined)
      .map(([key, capability]) => ({ key, capability, plugin })),
  )

  if (entries.length === 0)
    return

  const nextCapabilities: RegisteredCapabilityMap = { ...capabilityStore.value }

  for (const { key, capability, plugin } of entries)
    Reflect.set(nextCapabilities, key, { capability, plugin })

  capabilityStore.value = nextCapabilities
}

/**
 * 同步读取已注册且处于可用状态的插件能力；未注册或所属插件不可用时返回 undefined
 *
 * @param key 能力键名
 * @returns 能力实现或 undefined
 */
export function getCapability<TKey extends keyof PluginCapabilityMap>(
  key: TKey,
): PluginCapabilityMap[TKey] | undefined {
  const record = capabilityStore.value[key]

  if (!record || !isPluginActive(record.plugin))
    return undefined

  return record.capability
}

/**
 * 响应式读取插件能力，随能力注册及后端启用状态自动更新
 *
 * @param key 能力键名
 * @returns 计算引用，不可用时值为 undefined
 */
export function useCapability<TKey extends keyof PluginCapabilityMap>(
  key: TKey,
): ComputedRef<PluginCapabilityMap[TKey] | undefined> {
  return computed(() => getCapability(key))
}

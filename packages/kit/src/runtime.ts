import { shallowRef } from 'vue'

/** 后端已启用的模块和插件标识集合 */
const enabledBackendPlugins = shallowRef<ReadonlySet<string>>(new Set())

/**
 * 写入后端已启用的模块和插件标识；清单缺失时暂时隐藏依赖后端的入口
 *
 * @param plugins 后端返回的启用标识列表或 null
 */
export function setEnabledBackendPlugins(plugins: Nullable<readonly string[]>): void {
  enabledBackendPlugins.value = new Set(plugins ?? [])
}

/**
 * 判断后端是否启用了指定模块或插件
 *
 * @param pluginKey 后端模块或插件标识
 * @returns 可用时返回 true
 */
export function isBackendPluginEnabled(pluginKey: string): boolean {
  return enabledBackendPlugins.value.has(pluginKey)
}

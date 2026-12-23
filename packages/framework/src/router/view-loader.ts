import type { OperationLogDefinition } from '@panova/framework/mechanisms/operation-log'
import type { RecordDefinition } from '@panova/framework/mechanisms/record'
import type { Component } from 'vue'
import { getInactivePluginViews, getPluginDeclarations, getPluginViews, isPluginActive } from '@panova/kit'
import { uniq } from 'es-toolkit'
import { defineComponent, h } from 'vue'
import { getRouterHost } from './host'
import { NAMESPACES } from './namespaces'

/** 视图查找结果：命中可用视图、命中未启用或未安装插件视图、或普通缺失视图 */
export type ViewMatchResult =
  | { status: 'found', loader: () => Promise<PageModule> }
  | { status: 'plugin-unavailable' }
  | { status: 'missing' }

/** 页面入口模块，默认导出页面组件 */
export interface PageModule {
  /** 页面组件默认导出 */
  default: Component
}

/** 页面目录下 `record.ts` 的模块结构，默认导出记录页声明 */
export interface RecordModule {
  /** 记录页声明默认导出 */
  default: RecordDefinition
}

/** 页面目录下 `operation-log.ts` 的模块结构，默认导出操作日志声明 */
export interface OperationLogModule {
  /** 操作日志声明默认导出 */
  default: OperationLogDefinition<unknown>
}

/**
 * 给页面增加以路由名命名的外层组件，供 KeepAlive 的 include 按路由控制缓存
 * 同一页面被多个路由复用时，各路由仍使用独立的组件名
 *
 * @param loader 页面组件的异步加载器
 * @param routeName 注册到 Vue Router 的路由名，同时用于 KeepAlive 的 include 匹配
 * @returns 新的加载器，返回以路由名命名的外层组件
 */
export function withRouteName(loader: () => Promise<PageModule>, routeName: string): () => Promise<Component> {
  return () =>
    loader().then(mod => defineComponent({
      name: routeName,
      render: () => h(mod.default),
    }))
}

/**
 * 确定页面组件的查找目录；先查所属后台的页面目录，再查共用页面目录
 *
 * @param namespaceKey 后台分区 key
 * @returns 按查找优先级排列的视图根目录列表，已去重
 */
export function getViewRoots(namespaceKey: string): string[] {
  const namespace = Object.values(NAMESPACES).find(item => item.key === namespaceKey)

  const primaryRoot = namespace?.viewRoot ?? `(${namespaceKey})`

  // 去重是为了避免某个分区本身就配置成 `(shared)` 时重复查找同一路径
  return uniq([primaryRoot, '(shared)'])
}

/**
 * 去掉前端包和 `views/` 前缀，使宿主与插件注册的视图映射键都统一为 `(scope)/...` 形式
 *
 * @param key `import.meta.glob` 产生的路径键或插件显式声明的视图键
 * @returns 归一化后的视图路径键
 */
export function normalizeViewModuleKey(key: string): string {
  return key.replace(/^(?:\.\/|\/)?(?:src\/)?views\//, '')
}

/**
 * 从宿主扫描结果与已安装插件注册表中按候选路径依次查找模块加载器
 *
 * @param hostModules 宿主应用扫描到的模块映射
 * @param pluginModules 插件注册的模块映射
 * @param candidates 按优先级排列的候选相对路径
 * @returns 命中的异步加载器，未命中时返回 null
 */
export function findModuleLoader<T>(
  hostModules: Record<string, () => Promise<T>>,
  pluginModules: Readonly<Record<string, () => Promise<T>>>,
  candidates: string[],
): Nullable<() => Promise<T>> {
  const merged = new Map<string, () => Promise<T>>()

  for (const [key, loader] of Object.entries(hostModules))
    merged.set(normalizeViewModuleKey(key), loader)

  for (const [key, loader] of Object.entries(pluginModules))
    merged.set(normalizeViewModuleKey(key), loader)

  const matched = candidates.find(candidate => merged.has(candidate))

  return matched
    ? (merged.get(matched) ?? null)
    : null
}

/**
 * 去除后端 `component` 字段的多余斜线与 Vue 后缀
 *
 * @param path 后端菜单的 `component` 字段
 * @returns 规范化后的组件路径
 */
export function toCleanViewPath(path: string): string {
  return path.trim().replace(/^\/+/, '').replace(/\.vue$/, '').replace(/\/+$/, '')
}

/**
 * 根据后端 component 字段生成可能的视图文件路径，兼容 `foo.vue` 和 `foo/index.vue`
 *
 * @param root 视图根目录，如 `(platform)`、`(shared)`
 * @param path 后端菜单的 component 字段
 * @returns 按匹配优先级排列的候选文件路径
 */
export function toViewCandidates(root: string, path: string): string[] {
  const cleanPath = toCleanViewPath(path)

  return [
    `${root}/${cleanPath}.vue`,
    `${root}/${cleanPath}/index.vue`,
  ]
}

/**
 * 按后台分区和组件路径匹配页面视图，结合 `pluginId` 与插件激活状态区分“插件不可用”和“组件路径写错”
 *
 * @param namespaceKey 后台分区 key，决定优先查找的视图根目录
 * @param path 后端菜单的 `component` 字段，兼容 `foo.vue` 和 `foo/index.vue` 两种写法
 * @param pluginId 菜单所属前端插件标识；为空表示宿主核心菜单
 * @returns 视图匹配结果
 */
export function matchViewLoader(namespaceKey: string, path: string, pluginId?: string): ViewMatchResult {
  // 1. 菜单显式绑定了插件且该插件未启用时直接判定为插件不可用
  const ownerPluginId = pluginId?.trim()

  if (ownerPluginId && !isPluginActive(ownerPluginId))
    return { status: 'plugin-unavailable' }

  // 2. 按后台分区优先级在宿主视图与已启用插件视图中查找加载器
  const candidates = getViewRoots(namespaceKey).flatMap(root => toViewCandidates(root, path))

  const loader = findModuleLoader(getRouterHost().viewModules, getPluginViews(), candidates)

  if (loader)
    return { status: 'found', loader }

  // 3. 菜单未显式标注插件 ID 时，检查是否落在未启用插件的视图中以区分配置错误
  if (!ownerPluginId) {
    const inactiveLoader = findModuleLoader({}, getInactivePluginViews(), candidates)

    if (inactiveLoader)
      return { status: 'plugin-unavailable' }
  }

  return { status: 'missing' }
}

/**
 * 根据后端菜单的 `component` 字段查找页面，找不到时显示 404
 *
 * @param namespaceKey 后台分区 key，决定优先查找的视图根目录
 * @param path 后端菜单的 `component` 字段，兼容 `foo.vue` 和 `foo/index.vue` 两种写法
 * @param pluginId 菜单所属前端插件标识；为空表示宿主核心菜单
 * @returns 页面组件的异步加载器；找不到时返回 404 页加载器并输出告警
 */
export function loadView(namespaceKey: string, path: string, pluginId?: string): () => Promise<PageModule> {
  const matched = matchViewLoader(namespaceKey, path, pluginId)

  if (matched.status === 'found')
    return matched.loader

  if (matched.status === 'missing')
    console.warn(`[路由] 未找到动态组件：${namespaceKey}:${path}`)

  return getRouterHost().errorPages.notFound
}

/**
 * 在页面目录下查找同名声明文件；`component` 写成 `foo/index` 或 `foo` 时都查 `foo/<fileName>`
 *
 * @param hostModules 宿主扫描到的声明模块
 * @param pluginModules 插件注册的声明模块
 * @param namespaceKey 后台分区 key，决定优先查找的视图根目录
 * @param path 后端菜单的 `component` 字段
 * @param fileName 声明文件名
 * @returns 声明的异步加载器；同目录没有该文件时返回 null
 */
export function findPageModule<T>(
  hostModules: Record<string, () => Promise<T>>,
  pluginModules: Readonly<Record<string, () => Promise<T>>>,
  namespaceKey: string,
  path: string,
  fileName: string,
): Nullable<() => Promise<T>> {
  const pageDir = toCleanViewPath(path).replace(/\/index$/, '')

  const candidates = getViewRoots(namespaceKey).map(root => `${root}/${pageDir}/${fileName}`)

  return findModuleLoader(hostModules, pluginModules, candidates)
}

/**
 * 查找页面同目录下的记录页声明 `record.ts`；`component` 写成 `foo/index` 或 `foo` 时都查 `foo/record.ts`
 *
 * @param namespaceKey 后台分区 key，决定优先查找的视图根目录
 * @param path 后端菜单的 `component` 字段
 * @returns 记录页声明的异步加载器；同目录没有 `record.ts` 时返回 null
 */
export function loadRecordDefinition(namespaceKey: string, path: string): Nullable<() => Promise<RecordModule>> {
  return findPageModule(getRouterHost().recordModules, getPluginDeclarations('record'), namespaceKey, path, 'record.ts')
}

/**
 * 加载全局记录页并注入该业务的记录页配置，外层组件以路由名命名
 * KeepAlive 按组件名决定是否缓存，不同记录 ID 的实例由页面出口处的路径 key 区分
 *
 * @param loader 页面 `record.ts` 的异步加载器
 * @param routeName 记录页路由名
 * @returns 记录页组件的异步加载器
 */
export function loadRecordPage(loader: () => Promise<RecordModule>, routeName: string): () => Promise<Component> {
  return async () => {
    const [page, record] = await Promise.all([
      import('../mechanisms/record/[id].vue'),
      loader(),
    ])

    return defineComponent({
      name: routeName,
      render: () => h(page.default, { definition: record.default }),
    })
  }
}

/**
 * 加载全局操作日志页并注入该业务的操作日志声明，外层组件以路由名命名
 * KeepAlive 按组件名决定是否缓存，不同单据的实例由页面出口处的路径 key 区分
 *
 * @param loader 页面 `operation-log.ts` 的异步加载器
 * @param routeName 操作日志页路由名
 * @returns 操作日志页组件的异步加载器
 */
export function loadOperationLogPage(
  loader: () => Promise<OperationLogModule>,
  routeName: string,
): () => Promise<Component> {
  return async () => {
    const [page, declaration] = await Promise.all([
      import('../mechanisms/operation-log/[id].vue'),
      loader(),
    ])

    return defineComponent({
      name: routeName,
      render: () => h(page.default, { definition: declaration.default }),
    })
  }
}

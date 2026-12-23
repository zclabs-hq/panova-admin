import type { App, Component } from 'vue'

/**
 * 宿主类型扩展表，由应用框架通过 `declare module '@panova/kit'` 补充路由、菜单和语言标识类型
 */
export interface PluginHostTypes {}

/** 按键读取宿主补充的类型，未补充时退回到默认类型 */
export type PluginHostType<TKey extends string, TFallback> = PluginHostTypes extends Record<TKey, infer TValue>
  ? TValue
  : TFallback

/** 插件动态模块默认导出结构，供 `import.meta.glob<PluginModule<T>>` 复用 */
export interface PluginModule<T = unknown> {
  /** 模块默认导出 */
  default: T
}

/** 业务页面异步加载器 */
export type PluginViewLoader = () => Promise<PluginModule<Component>>

/** 页面附属声明异步加载器 */
export type PluginDeclarationLoader<T = unknown> = () => Promise<PluginModule<T>>

/**
 * 页面附属声明类型表，各业务或框架通过 `declare module '@panova/kit'` 扩展键名与声明结构
 */
export interface PluginDeclarationMap {}

/** 插件按声明类型提供的异步模块映射 */
export type PluginDeclarations = {
  [TKey in keyof PluginDeclarationMap]?: Record<string, PluginDeclarationLoader<PluginDeclarationMap[TKey]>>
}

/** 插件语言包异步加载器 */
export type PluginLocaleLoader = () => Promise<{ default: Record<string, unknown> }>

/** 插件静态路由定义 */
export interface PluginRouteDefinition {
  /** 挂载到的后台分区键；缺省时作为顶层路由注册 */
  namespace?: string
  /** 路由配置 */
  route: PluginHostType<'route', unknown>
}

/** 插件静态菜单定义 */
export interface PluginMenuDefinition {
  /** 挂载到的后台分区键，如 `platform` 或 `workspace` */
  namespace: string
  /** 菜单树列表 */
  menus: PluginHostType<'menu', unknown>[]
}

/**
 * 宿主结构化槽位类型表，应用框架可通过 `declare module '@panova/kit'` 注册带固定结构的扩展槽
 */
export interface PluginStructuredSlotMap {}

/** 结构化槽位定义联合类型 */
export type StructuredPluginSlotDefinition = {
  [TSlot in keyof PluginStructuredSlotMap]: PluginStructuredSlotMap[TSlot] & {
    /** 结构化槽位名称 */
    slot: TSlot
  }
}[keyof PluginStructuredSlotMap]

/** UI 扩展槽定义，用于向 `<PluginSlot name="..." />` 注入组件或按钮 */
export interface PluginUiSlotDefinition {
  /** 目标扩展槽名称，如 `profile:approval`、`order:toolbar` */
  slot: string
  /** 槽位内唯一标识，用于去重和渲染 key */
  key: string
  /** 要渲染的组件 */
  component: Component
  /** 展示排序，数值越小越靠前 */
  order?: number
  /** 所需权限码（单个或多个，满足其一即可展示）；由 `PluginSlot` 统一调用安装时传入的权限判断函数 */
  permission?: string | string[]
  /** 额外的展示条件判断 */
  when?: (slotProps: Record<string, unknown>) => boolean
  /** 传给渲染组件的固定属性 */
  props?: Record<string, unknown>
}

/** 插件 `slots` 数组接受的槽位定义 */
export type PluginSlotDefinition = PluginUiSlotDefinition | StructuredPluginSlotDefinition

/**
 * 跨插件能力类型表，提供方通过 `declare module '@panova/kit'` 扩展键名与方法签名
 */
export interface PluginCapabilityMap {
  [capabilityKey: `plugin:${string}`]: unknown
}

/** 安装插件时的宿主配置 */
export interface InstallPluginsOptions {
  /** 检查当前用户是否拥有指定权限码，供 `<PluginSlot>` 统一校验按钮权限 */
  hasPermission?: (permission: string | string[]) => boolean
  /** 宿主内置模块直接注入的扩展槽，不进入已安装插件列表，空插件列表时仍生效 */
  slots?: readonly PluginSlotDefinition[]
}

/** 前端插件定义 */
export interface PanovaPlugin {
  /** 插件唯一标识 */
  id: string
  /** 插件展示名称 */
  name: string
  /** 依赖的后端模块或插件标识，后端未启用时前端对应功能自动失效 */
  backendPlugins?: readonly string[]
  /** 提供的页面模块，键为视图路径 */
  views?: Record<string, PluginViewLoader>
  /** 提供的页面附属声明（按需注册，如 `record` / `operationLog` / `approval` 等） */
  declarations?: PluginDeclarations
  /** 不经菜单管理、直接注册的静态路由（如详情页、填写页） */
  routes?: readonly PluginRouteDefinition[]
  /** 纯前端内置静态菜单（不写入后端菜单管理） */
  menus?: readonly PluginMenuDefinition[]
  /** 按语言标识提供的异步语言包加载器 */
  locales?: Partial<Record<Extract<PluginHostType<'locale', string>, string>, PluginLocaleLoader>>
  /** 扩展槽注册列表（包含 `<PluginSlot>` 界面槽位及宿主注册的结构化槽位） */
  slots?: readonly PluginSlotDefinition[]
  /** 对外暴露的能力实现（如 `'plugin:approval'`） */
  capabilities?: Partial<PluginCapabilityMap>
  /** 可选安装钩子，用于执行 `app.use(...)` 等应用初始化逻辑 */
  setup?: (app: App) => void
}

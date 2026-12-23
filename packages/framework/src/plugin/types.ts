import type { SettingDefinitionType, SettingGroupType } from '@panova/framework/enums'
import type { EffectiveSettingResult } from '@panova/framework/service/api'
import type { Component, Ref } from 'vue'
import type { z } from 'zod'

/** 通知中心扩展页签在铃铛弹层与“我的消息”页面共用的控制器 */
export interface NotificationTabController {
  /** 当前身份是否可见该页签 */
  available: Readonly<Ref<boolean>>
  /** 列表加载状态 */
  loading: Readonly<Ref<boolean>>
  /** 页签未读或待办计数，大于 0 时累加到铃铛角标 */
  count: Readonly<Ref<number>>
  /** 当前列表是否为空 */
  empty: Readonly<Ref<boolean>>
  /** 点击“查看全部”时触发的跳转逻辑 */
  viewAll: () => void
  /** 当前身份启用该页签时启动实时状态或计数监听 */
  start: () => void
  /** 停止监听或计数统计 */
  stop: () => void
  /** 打开弹层等时机按需刷新计数 */
  refreshCount?: () => Promise<void> | void
}

/** 创建通知中心扩展页签控制器时传入的宿主参数 */
export interface NotificationTabMountOptions {
  /** 使用场景：`bell` 为顶栏铃铛弹层，`page` 为我的消息页面 */
  mode: 'bell' | 'page'
  /** 最大展示条数 */
  limit: number
  /** 当前页签是否处于展示并需要加载数据的状态 */
  enabled: () => boolean
  /** 在弹层中选中一条记录后的宿主回调（如关闭弹层） */
  onSelected?: () => void
  /** 当身份切换导致该页签不可用时重置选中页签 */
  onUnavailable?: () => void
}

/** 通知中心扩展页签配置 */
export interface NotificationTabDefinition {
  /** 页签唯一标识 */
  key: string
  /** 页签标题的国际化键 */
  labelKey: string
  /** 页签计数徽标文案键（接收 `{ count }` 插值） */
  badgeLabelKey?: string
  /** “查看全部”按钮的国际化键 */
  viewAllLabelKey?: string
  /** “我的消息”选中该页签但未打开右侧详情时的提示文案键 */
  selectHintKey?: string
  /** 展示排序，数值越小越靠前 */
  order?: number
  /** 为当前铃铛弹层或“我的消息”页面创建控制器 */
  createController: (options: NotificationTabMountOptions) => NotificationTabController
  /** 顶栏铃铛弹层使用的列表组件 */
  bellComponent: Component
  /** “我的消息”页面左侧使用的列表组件 */
  pageComponent: Component
}

/** 系统设置面板从设置中心读取的状态与操作集合 */
export interface SettingCenterContext {
  /** 当前正在编辑的配置草稿视图 */
  draft: Readonly<Ref<Nullable<EffectiveSettingResult>>>
  /** 是否正在提交保存 */
  saving: Readonly<Ref<boolean>>
  /** 当前设置组的取值来源状态 */
  overrideState: Readonly<Ref<'global' | 'inherited' | 'overridden'>>
  /** 当前设置组保存校验失败后的字段错误映射 */
  validationErrors: Readonly<Ref<Readonly<Record<string, string>>>>
  /** 判断字段是否可展示 */
  fieldVisible: (settingKey: SettingDefinitionType, fieldKey: string) => boolean
  /** 判断字段是否可编辑 */
  fieldEditable: (settingKey: SettingDefinitionType, fieldKey: string) => boolean
  /** 判断字段是否只读 */
  fieldReadonly: (settingKey: SettingDefinitionType, fieldKey: string) => boolean
  /** 更新单个字段的草稿值 */
  updateField: <TValue extends object, TKey extends keyof TValue & string>(
    settingKey: SettingDefinitionType,
    section: (view: EffectiveSettingResult) => Nullable<TValue> | undefined,
    key: TKey,
    value: TValue[TKey],
  ) => void
  /** 清除租户对当前设置组的覆盖，恢复继承平台默认 */
  revertActiveSetting: () => Promise<void> | void
}

/** 系统设置扩展面板配置 */
export interface SettingPanelDefinition {
  /** 设置组编码，与后端 settingKey 对应 */
  key: SettingDefinitionType
  /** 所属设置分类 */
  category: SettingGroupType
  /** 展示排序，数值越小越靠前 */
  order?: number
  /** 额外显隐判断，如依赖后端模块状态 */
  visible?: () => boolean
  /** 面板组件 */
  panel: Component
  /** 从设置查询结果中读取该设置组的取值 */
  value: (view: EffectiveSettingResult) => unknown
  /** 保存前的 Zod 校验规则工厂 */
  schema?: () => z.ZodType
}

/** 工作台 12 栏栅格支持的宽度档位 */
export type DashboardWidgetSpan = 3 | 4 | 6 | 8 | 12

/** 工作台卡片容器传入的布局参数 */
export interface DashboardWidgetProps {
  /** 当前 12 栏栅格宽度档位 */
  span?: DashboardWidgetSpan
  /** 是否处于工作台编辑态 */
  editing?: boolean
}

/** 工作台卡片适用的后台分区范围 */
export type DashboardWidgetWorkspace = 'platform' | 'workspace' | 'both'

/**
 * 工作台卡片扩展定义
 * 组件字段固定命名为 widget（严禁使用 component，避免被插件引擎误判为 UI 扩展槽）
 */
export interface DashboardWidgetDefinition {
  /** 卡片唯一标识，如 system.platform-tenant-kpi、system.workspace-overview */
  key: string
  /** 卡片标题的国际化键 */
  titleKey: string
  /** 卡片说明的国际化键 */
  descriptionKey?: string
  /** 适用工作区：platform 仅平台后台，workspace 仅租户工作区，both 两端共用 */
  workspace: DashboardWidgetWorkspace
  /** 展示所需权限码，未声明时不校验操作权限 */
  permission?: string | string[]
  /** 默认展示顺序，数值越小越靠前 */
  order?: number
  /** 默认是否显示，缺省为 true */
  defaultVisible?: boolean
  /** 12 栏栅格默认宽度档位 */
  defaultSpan: DashboardWidgetSpan
  /** 编辑态允许放大或缩小的宽度档位列表 */
  allowedSpans: readonly DashboardWidgetSpan[]
  /** 是否为演示卡片，在首页布局中标为示例 */
  isSample?: boolean
  /** 卡片渲染组件 */
  widget: Component
}

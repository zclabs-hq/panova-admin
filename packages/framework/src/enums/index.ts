import type { SettingDefinitionType as CoreSettingKey } from './generated'

/** 装配的插件按实际设置键登记值类型 */
export interface PluginSettingValues {}

/** 内置设置和已装配的插件设置 */
export type SettingDefinitionType = CoreSettingKey | keyof PluginSettingValues

export * from './common/status'
export * from './dict'
export * from './generated'
export * from './log'
export * from './system/announcement'
export * from './system/data-scope'
export * from './system/identity'
export * from './system/login-session'
export * from './system/menu'
export * from './system/menu-domain'
export * from './system/message'
export * from './system/recycle-bin'
export * from './system/role-user-source'
export * from './system/task'

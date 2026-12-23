import type { DriveStep } from 'driver.js'
import type { Component } from 'vue'

/** 单个导览步骤，插件定义导览时不必直接依赖 driver.js */
export type TourStep = DriveStep

/** 导览编号，宿主导览用短名，插件导览带插件前缀，如 `workflow.designer` */
export type TourId = string

/** 判断可用性和生成步骤时读取的界面状态 */
export interface TourContext {
  /** 当前是否为移动端布局 */
  isMobile: boolean
  /** 当前后台是否注册了某个菜单页面 */
  hasMenuRoute: (routeName: string) => boolean
  /** 结束当前导览并启动另一条，用于在最后一步转到相关导览 */
  start: (id: TourId) => Promise<void>
}

/** 单条导览的定义；宿主导览登记在 `registry.ts`，插件导览通过 `shell:tour` 扩展槽登记 */
export interface TourDefinition {
  /** 导览编号，调用方按它启动 */
  id: TourId
  /** 导览菜单里显示的名称文案键 */
  titleKey: string
  /** 导览菜单里的图标 */
  icon: Component
  /** global 在导览菜单里始终列出；page 只在当前页面有对应区域时列在「本页」下 */
  scope: 'global' | 'page'
  /** 插件导览的排序，数值越小越靠前；宿主导览按注册表顺序 */
  order?: number
  /** 权限、偏好或页面区域不满足时返回 false，菜单不列出，也不能启动 */
  available?: (context: TourContext) => boolean
  /** 导览所在页面，当前不在这个页面时先跳转；返回空时就地开始 */
  path?: () => string | undefined
  /** 所在页面要先切到对应分区时设为 true，页面用 `useTourHost` 登记准备函数，准备好后才开始 */
  host?: boolean
  /** 按当前界面生成步骤，返回空数组时不启动 */
  steps: (context: TourContext) => TourStep[]
}

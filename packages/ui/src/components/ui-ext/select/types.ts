import type { Component } from 'vue'

/** 下拉选项值的允许类型 */
export type SelectOptionValue = string | number | boolean

/** 选项搜索模式：默认本地过滤、短列表自动、强制关闭、远程搜索 */
export type OptionSearchMode = 'auto' | 'none' | 'local' | 'remote'

/** 通用下拉选项；业务方可在此结构上附加领域字段 */
export interface SelectOption<TValue extends SelectOptionValue = SelectOptionValue> {
  /** 展示文案 */
  label: string
  /** 选项值，进入 modelValue */
  value: TValue
  /** 下拉分组标题，标题相同的选项归入同一组 */
  groupLabel?: string
  /** 前置图标组件 */
  icon?: Component
  /** 右侧次要提示，如编码、格式示例；只在下拉项中展示 */
  hint?: string
  /** 禁用选项，禁用时不可选择 */
  disabled?: boolean
  /**
   * 本地搜索使用的纯文本
   * 复杂选项不能依赖 DOM 拼接结果碰巧可搜索，必须显式提供
   */
  searchText?: string
}

import type { CustomFieldType } from '@panova/framework/enums'
import type { DataTableLayoutSnapshot } from '@panova/framework/types/table-layout'
import type { TableFilterInitializationResult } from './table-filter.types'

/** 布局已重置或无法解析时只返回版本号，表格使用默认列设置 */
export interface TableLayoutResult extends DataTableLayoutSnapshot {
  /** 列布局乐观锁版本号 */
  version: number
}

/** 同一个字段只属于一个权限分组 */
export interface TableFieldPermissionsResult {
  /** 可编辑字段键列表，自定义字段带 `ext.` 前缀 */
  editable: string[]
  /** 只读字段键列表，自定义字段带 `ext.` 前缀 */
  readOnly: string[]
  /** 隐藏字段键列表，自定义字段带 `ext.` 前缀 */
  hidden: string[]
}

/** 面向业务表格渲染的精简自定义字段定义，仅包含当前用户可见的启用字段 */
export interface TableCustomFieldResult {
  /** 字段键 */
  fieldKey: string
  /** 字段显示名称 */
  label: string
  /** 字段类型 */
  fieldType: CustomFieldType
  /** 是否必填 */
  required: boolean
  /** 是否默认在表格中展示 */
  showInTable: boolean
  /** 是否允许筛选 */
  filterable: boolean
  /** 是否开启字段权限管控 */
  permissionControlled: boolean
  /** 字典编码，仅 DICT 类型存在 */
  dictCode?: string
  /** 静态选项列表，仅 SELECT 类型存在 */
  options?: string[]
  /** 展示顺序 */
  sort: number
}

/** 统一表格初始化响应，对应后端 `SysTableInitVO` */
export interface TableInitializeResult {
  /** 当前用户在该工作区下的列布局，未保存时为 null */
  layout: Nullable<TableLayoutResult>
  /** 筛选字段与个人视图，纯布局表格为 null */
  filter: Nullable<TableFilterInitializationResult>
  /** 字段权限分组结果 */
  fieldPermissions: TableFieldPermissionsResult
  /** 当前用户可见的启用自定义字段定义 */
  customFields: TableCustomFieldResult[]
  /** 是否因存在不可编辑的必填字段而限制新增 */
  createRestricted: boolean
  /** 是否因存在不可编辑或不支持导入的必填字段而限制导入 */
  importRestricted: boolean
}

import type { CommonStatus } from '@panova/framework/enums'
import type { BaseVO } from '@panova/framework/service/types'
import type { TenantMenuResult } from './tenant-menu.types'

/** 菜单记录 */
export interface SysMenuResult extends BaseVO {
  /** 父节点 ID */
  parentId: string
  /** 菜单名称 */
  name: string
  /** 菜单类型：0-目录(M) 1-菜单(C) 2-按钮(F) */
  type: number
  /** 多语言 Key */
  i18nKey?: string
  /** 路由名称 */
  routeName?: string
  /** 路由路径 */
  routePath?: string
  /** 前端组件路径 */
  component?: string
  /** 图标标识 */
  icon?: string
  /** 是否可见：0-隐藏 1-显示 */
  visible?: CommonStatus
  /** 路由缓存：0-否 1-是 */
  keepAlive?: CommonStatus
  /** 外链地址 */
  linkUrl?: string
  /** 内嵌 iframe 链接 */
  iframeUrl?: string
  /** 权限标识 */
  permission?: string
  /** 顶层分组 label（i18n key）；只在顶层菜单上有意义 */
  groupLabel?: string
  /** 所属前端插件标识；为空表示宿主核心菜单 */
  pluginId?: string
  /** 可分配域集合：1-平台 2-租户 */
  domains: number[]
  /** 排序值 */
  sort: number
  /** 状态：0-禁用 1-启用 */
  status: CommonStatus
  /** 子节点（前端构建树后附加） */
  children?: SysMenuResult[]
  /** 租户菜单关系；仅租户工作区菜单树返回 */
  tenantMenu?: TenantMenuResult
}

/**
 * 菜单创建参数
 *
 * 去掉审计字段（BaseVO）与前端特有的 children；
 */
export type MenuCreateParams =
  & Omit<SysMenuResult, keyof BaseVO | 'children' | 'parentId' | 'sort' | 'status'>
  & Partial<Pick<SysMenuResult, 'parentId' | 'sort' | 'status'>>

/** 菜单更新参数：在创建参数基础上必须携带 id 与 version */
export type MenuUpdateParams = MenuCreateParams & {
  id: string
  version: number
}

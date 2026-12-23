import type { CommonStatus } from '@panova/framework/enums'
import type { BaseVO } from '@panova/framework/service/types'

/** 部门接口返回的数据，字段与后端 `SysDeptVO` 一一对应 */
export interface SysDeptResult extends BaseVO {
  /** 所属组织 ID，关联 sys_org.id */
  orgId: string
  /** 父节点 ID，0 表示同组织内部门树根 */
  parentId: string
  /** 祖先节点 ID 串 */
  ancestors?: string
  /** 层级深度，同组织内根部门为 1 */
  level?: number
  /** 部门名称 */
  name: string
  /** 部门编码，同组织内唯一 */
  code: string
  /** 排序值 */
  sort: number
  /** 状态：0-禁用 1-启用 */
  status: CommonStatus
}

/** 部门树接口返回的数据，字段与后端 `SysDeptTreeVO` 一一对应 */
export interface SysDeptTreeResult extends SysDeptResult {
  /** 子部门 */
  children?: SysDeptTreeResult[]
}

/** 部门创建参数 */
export type DeptCreateParams =
  & Omit<SysDeptResult, keyof BaseVO | 'parentId' | 'level' | 'ancestors' | 'sort' | 'status'>
  & Partial<Pick<SysDeptResult, 'parentId' | 'sort' | 'status'>>

/** 部门更新参数 */
export type DeptUpdateParams = DeptCreateParams & {
  id: string
  version: number
  /** 状态变更同步到下级部门；停用时存在启用的下级必须传 true，启用时传 true 会一并启用 */
  cascade?: boolean
}

/** 停用或启用部门时可以一并处理的下级，字段与后端 `SysDeptStatusImpactVO` 一一对应 */
export interface SysDeptStatusImpactResult {
  /** 状态与目标不同的下级部门数，包含各层级 */
  childDeptCount: number
}

/** 部门搜索参数 */
export type DeptSearchParams = Partial<Pick<SysDeptResult, 'orgId' | 'name' | 'code' | 'status'>>

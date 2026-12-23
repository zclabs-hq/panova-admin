import type { RecycleBinStatus, WorkspaceType } from '@panova/framework/enums'
import type { PageParams } from '@panova/framework/service/types'

/** 回收站状态下拉筛选值，空串表示查询全部状态 */
export type RecycleBinStatusSearchValue = '' | `${RecycleBinStatus}`

/** 回收站记录展示结果，对应后端 SysRecycleBinVO */
export interface RecycleBinResult {
  /** 主键 ID */
  id: string
  /** 工作区类型码：1 平台后台，2 租户工作区 */
  workspaceType: WorkspaceType
  /** 业务类型编码 */
  bizType: string
  /** 业务类型展示名称 */
  bizTypeLabel: string
  /** 被删除记录的主表主键 ID */
  bizId: string
  /** 业务单据编号或编码 */
  bizNo: Nullable<string>
  /** 业务展示标题或名称 */
  bizTitle: string
  /** 删除时留存的关键只读摘要 */
  snapshotSummary: Nullable<Record<string, unknown>>
  /** 原业务记录所属组织 ID */
  orgId: Nullable<string>
  /** 原业务记录所属部门 ID */
  deptId: Nullable<string>
  /** 逻辑删除时间 */
  deletedAt: string
  /** 执行删除的用户 ID */
  deletedBy: Nullable<string>
  /** 执行删除的用户名称 */
  deletedByName: Nullable<string>
  /** 自动物理清理到期时间，为空表示永久保留 */
  expireAt: Nullable<string>
  /** 回收站状态码：0 可恢复，1 已恢复，2 已彻底清理 */
  status: RecycleBinStatus
  /** 恢复时间 */
  restoredAt: Nullable<string>
  /** 执行恢复的用户 ID */
  restoredBy: Nullable<string>
  /** 执行恢复的用户名称 */
  restoredByName: Nullable<string>
  /** 对应业务模块处理器当前是否已装配可用 */
  handlerAvailable: boolean
  /** 乐观锁版本号 */
  version: number
}

/** 当前工作区可用的回收站业务类型选项，对应后端 SysRecycleBinTypeVO */
export interface RecycleBinTypeOptionResult {
  /** 业务类型编码 */
  bizType: string
  /** 业务类型展示名称 */
  label: string
}

/** 回收站列表的表单搜索条件 */
export type RecycleBinSearchParams = Pick<RecycleBinResult, 'bizType'> & {
  /** 单据编号或标题关键字 */
  keyword: string
  /** 回收站状态筛选值 */
  status: RecycleBinStatusSearchValue
}

/** 回收站分页查询请求参数 */
export type RecycleBinPageParams = Partial<Pick<RecycleBinResult, 'bizType' | 'status'>> & PageParams & {
  /** 单据编号或标题关键字 */
  keyword?: string
}

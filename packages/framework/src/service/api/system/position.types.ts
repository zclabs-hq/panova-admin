import type { CommonStatus } from '@panova/framework/enums'
import type { BaseVO, PageParams, StatusSearchValue } from '@panova/framework/service/types'

/** 岗位接口返回的数据，字段与后端 `SysPositionVO` 一一对应 */
export interface SysPositionResult extends BaseVO {
  /** 所属组织 ID */
  orgId?: string
  /** 所属组织名称；后端未返回时，前端会通过 `orgId` 查找 */
  orgName?: string
  /** 岗位名称 */
  name: string
  /** 岗位编码 */
  code: string
  /** 岗位简称 */
  abbr?: string
  /** 描述 */
  description?: string
  /** 排序值 */
  sort: number
  /** 状态：0-禁用 1-启用 */
  status: CommonStatus
}

/** 岗位创建参数，记录字段与 orgName 不提交，sort 和 status 可使用后端默认值 */
export type PositionCreateParams =
  & Omit<SysPositionResult, keyof BaseVO | 'orgName' | 'sort' | 'status'>
  & Partial<Pick<SysPositionResult, 'sort' | 'status'>>

/** 岗位更新参数：在创建参数基础上必须携带 id 与 version */
export type PositionUpdateParams = PositionCreateParams & {
  id: string
  version: number
}

/** 岗位搜索参数，status 为空时不限，0 为禁用，1 为启用 */
export type PositionSearchParams = Partial<Pick<SysPositionResult, 'name'>> & {
  status?: StatusSearchValue
}

/** 岗位分页查询参数 */
export type PositionPageParams = PositionSearchParams & PageParams

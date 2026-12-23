import type { CommonStatus, RoleUserSourceType } from '@panova/framework/enums'
import type { BaseVO, PageParams, StatusSearchValue } from '@panova/framework/service/types'

/** 角色接口返回的数据，字段与后端 `SysRoleVO` 一一对应 */
export interface SysRoleResult extends BaseVO {
  /** 角色名称 */
  name: string
  /** 角色编码 */
  code: string
  /** 描述 */
  description?: string
  /** 排序值 */
  sort: number
  /** 状态：0-禁用 1-启用 */
  status: CommonStatus
  /** 是否内置：0-普通 1-内置 */
  builtin: CommonStatus
}

/** 角色列表查询参数 */
export type RoleSearchParams = Partial<Pick<SysRoleResult, 'name' | 'code'>> & {
  /** 状态：'' 表示全部，'0' 禁用，'1' 启用 */
  status?: StatusSearchValue
}

/** 角色分页查询参数 */
export type RolePageParams = RoleSearchParams & PageParams

/** 角色已分配用户及授权来源，仅 MANUAL 来源可解绑，岗位继承时返回 positionName */
export interface RoleAssignedUserResult {
  userId: string
  account: string
  realName?: string
  /** 授权来源类型，字典 `role_user_source_type` */
  sourceType?: RoleUserSourceType
  /** 继承岗位名称，仅 sourceType 为岗位继承时有值 */
  positionName?: Nullable<string>
}

/** 角色已分配用户的查询条件，同后端 SysUserRoleQueryDTO */
export interface RoleUserSearchParams {
  /** 按账号或姓名模糊匹配 */
  keyword?: string
}

/** 角色已分配用户的分页参数 */
export type RoleUserPageParams = RoleUserSearchParams & PageParams

/** 新建角色参数 */
export type RoleCreateParams = Omit<SysRoleResult, keyof BaseVO | 'builtin'>

/** 更新角色参数 */
export type RoleUpdateParams = Partial<RoleCreateParams> & {
  id: string
  version: number
}

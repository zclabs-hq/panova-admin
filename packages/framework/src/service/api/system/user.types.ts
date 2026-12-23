import type { CommonStatus, PlatformRoleFilter, TenantStatus, UserGender } from '@panova/framework/enums'
import type { BaseVO, PageParams, StatusSearchValue } from '@panova/framework/service/types'
import type { SysDeptTreeResult } from './dept.types'
import type { SysOrgTreeResult } from './org.types'
import type { IdentityType } from './setting.types'
import type { FilterGroup, TableSortRule } from './table-filter.types'

/** 用户接口返回的数据，字段与后端 `SysUserVO` 一一对应 */
export interface SysUserResult extends BaseVO {
  /** 登录账号 */
  account: string
  /** 昵称 */
  nickname?: string
  /** 真实姓名 */
  realName?: string
  /** 邮箱 */
  email?: string
  /** 手机号 */
  phone?: string
  /** 头像地址 */
  avatar?: string
  /** 性别 */
  gender?: UserGender
  /** 状态：0-禁用 1-启用 */
  status: CommonStatus
  /** 最后登录 IP */
  lastLoginIp?: string
  /** 最后登录时间 */
  lastLoginTime?: string
  /** 最后修改密码时间 */
  lastPasswordUpdateTime?: string
  /**
   * 加入的活跃租户数；仅平台用户分页返回，用于显示“查看所属租户”
   * 其他接口返回 0
   */
  joinedTenantCount?: number
  /** 是否为平台用户；仅平台用户分页返回，其余接口为 false */
  platformRoleFlag?: boolean
  /**
   * 是否为共享账号：还加入了其他租户，或持有平台角色
   * 仅租户用户分页返回；共享账号的资料和密码不能由当前租户修改
   */
  sharedAccountFlag?: boolean
  /**
   * 当前租户的成员状态；仅租户用户分页返回
   * 租户内启停只改成员关系，用户页按该字段展示和切换启停
   */
  memberStatus?: CommonStatus
}

/** 用户列表与详情，不含组织、部门及岗位，归属信息需另查 /sys/user/{id}/context */
export type SysUserRow = SysUserResult

/** 用户创建参数，不提交记录字段，password 仅创建时使用，status 可使用后端默认值 */
export type UserCreateParams =
  & Omit<SysUserResult, keyof BaseVO | 'status'>
  & Partial<Pick<SysUserResult, 'status'>>
  & {
    /** 所属组织 ID（创建时建立用户-组织关联） */
    orgId?: string
    /** 所属部门 ID（创建时建立用户-部门关联） */
    deptId?: string
    /** 主岗位 ID（创建时建立用户-岗位关联） */
    positionId?: string
    /** 创建时必填明文密码 */
    password: string
  }

/** 把已有账号加入当前租户的参数，只需要登录账号 */
export type UserJoinParams = Pick<SysUserResult, 'account'>

/** 用户更新参数：在创建参数基础上必须携带 id 与 version；account/password 不可改 */
export type UserUpdateParams =
  & Partial<Omit<UserCreateParams, 'account' | 'password'>>
  & { id: string, version: number }

/**
 * 用户搜索参数，status 和 memberStatus 分别筛选账号与租户成员状态，空串表示不限
 * unassigned=1 仅查未分配组织的用户并忽略 orgId
 */
export type UserSearchParams =
  & Partial<Pick<SysUserResult, 'account' | 'nickname' | 'realName' | 'phone'>>
  & {
    /** 按所属组织过滤 */
    orgId?: string
    /** 按所属部门过滤 */
    deptId?: string
    /** 仅查询未分配组织的用户：1=是，0/未传=否；为 1 时后端忽略 orgId */
    unassigned?: CommonStatus
    status?: StatusSearchValue
    memberStatus?: StatusSearchValue
  }

/** 重置密码请求参数 */
export type UserResetPasswordParams = Pick<SysUserResult, 'id'> & {
  /** SHA-256 哈希后的新密码 */
  newPassword: string
}

/** 用户分页查询参数 */
export type UserPageParams = UserSearchParams & PageParams & {
  /** 已应用的高级筛选表达式 */
  filter?: FilterGroup
  /** 服务端字段目录排序 */
  sorting?: TableSortRule[]
}

/** 平台侧用户查询条件，按 `scope` 决定用户范围；不传则不加范围限制 */
export type PlatformUserSearchParams =
  & Partial<Pick<SysUserResult, 'account' | 'nickname' | 'realName' | 'phone'>>
  & {
    status?: StatusSearchValue
    /** 用户范围：平台用户 / 租户用户；清空后不传 */
    scope?: PlatformRoleFilter
  }

/** 平台用户分页查询参数 */
export type PlatformUserPageParams = PlatformUserSearchParams & PageParams & {
  /** 表头列筛选，API 层转换为后端已有的查询字段 */
  columnFilters?: { id: string, value: unknown }[]
  /** 已应用的高级筛选表达式 */
  filter?: FilterGroup
  /** 服务端字段目录排序 */
  sorting?: TableSortRule[]
}

/** 用户所属租户（平台侧查看），对应后端 `SysPlatformUserTenantVO` */
export interface PlatformUserTenantResult {
  /** 租户ID */
  tenantId: string
  /** 租户名称（简称） */
  tenantName: string
  /** 租户全称 */
  tenantFullName?: string
  /** 租户编码 */
  tenantCode?: string
  /** 租户状态：0-禁用 1-启用 2-归档 */
  tenantStatus: TenantStatus
  /** 是否已过订阅到期日 */
  expired?: boolean
}

/** 用户一种登录方式的登录锁定状态，对应后端 `SysUserLoginLockVO` */
export interface UserLoginLockResult {
  /** 登录方式：账号、邮箱或手机号 */
  identityType: IdentityType
  /** 连续失败次数，登录成功后清零 */
  failureCount: number
  /** 剩余锁定秒数，未锁定时为 0 */
  lockRemainingSeconds: number
}

/** 创建平台用户时同时保存的平台角色集合 */
export type PlatformUserCreateParams =
  & Omit<UserCreateParams, 'orgId' | 'deptId' | 'positionId'>
  & {
    roleIds: string[]
  }

/** 全量保存用户在平台工作区内的角色 */
export interface PlatformUserRoleUpdateParams {
  roleIds: string[]
  /** 用户版本号 */
  version: number
}

/** 用户归属设置中的简要角色信息，与可选角色列表使用相同字段 */
export interface UserContextRoleSummary {
  id: string
  name: string
  code: string
}

/**
 * 组织、部门和岗位的简要信息，主要归属用 primaryFlag，部门负责人用 principalFlag
 * 可选岗位带 deptId，同一岗位可按所属部门返回多条
 */
export interface UserContextNode {
  id: string
  name: string
  code?: string
  orgId?: string
  /** 仅岗位节点使用：关联的部门 ID，用于按部门过滤可选岗位 */
  deptId?: string
  /** 仅岗位使用，表示它关联的部门名称 */
  deptName?: string
  primaryFlag?: CommonStatus
  principalFlag?: CommonStatus
  /** 仅部门使用：该用户在此部门的直属上级，只在查询指定用户的归属时返回 */
  leaders?: UserContextLeader[]
}

/** 部门归属中的一位直属上级 */
export interface UserContextLeader {
  id: string
  /** 姓名；用户已不存在时缺省 */
  name?: string
  /** 是否仍是当前工作区的有效成员，0 表示已离开或被停用 */
  validFlag: CommonStatus
}

/** 指定用户已保存的角色、组织、部门和岗位 */
export interface UserContextResult {
  user?: SysUserResult
  roles: UserContextRoleSummary[]
  orgs: UserContextNode[]
  depts: UserContextNode[]
  positions: UserContextNode[]
  /** 当前租户的成员记录 ID，仅租户工作区返回 */
  memberId?: Nullable<string>
  /** 租户工作区为成员版本号，平台工作区为用户版本号 */
  memberVersion: number
}

/** 用户归属设置中可以选择的角色、组织、部门和岗位 */
export interface UserContextOptionsResult {
  roles: UserContextRoleSummary[]
  /** 可以勾选的组织树 */
  orgTree: SysOrgTreeResult[]
  /** 可以勾选的部门树；前端通过节点的 `orgId` 只显示已选组织下的部门 */
  deptTree: SysDeptTreeResult[]
  /** 岗位关系列表（节点带 `orgId`、`deptId`，可能因关联多部门而重复） */
  positions: UserContextNode[]
  /** 可选作直属上级的当前工作区有效成员，包含用户本人，前端选择时需排除 */
  leaderCandidates: UserContextLeaderCandidate[]
}

/** 可选作直属上级的工作区成员 */
export interface UserContextLeaderCandidate {
  id: string
  account: string
  /** 展示名称，优先真实姓名，其次昵称，最后账号 */
  name: string
}

/** 用户组织配置项 */
export interface UserContextOrgParams {
  orgId: string
  primaryFlag: CommonStatus
}

/** 用户部门配置项 */
export interface UserContextDeptParams {
  deptId: string
  primaryFlag: CommonStatus
  principalFlag: CommonStatus
  /** 该用户在此部门的直属上级 ID，最多 5 位；不设置时传空数组 */
  leaderUserIds: string[]
}

/** 用户岗位配置项 */
export interface UserContextPositionParams {
  positionId: string
  deptId: string
  primaryFlag: CommonStatus
}

/** 保存用户角色、组织、部门和岗位时提交的参数 */
export interface UserContextUpdateParams {
  orgs: UserContextOrgParams[]
  depts: UserContextDeptParams[]
  positions: UserContextPositionParams[]
  /** 租户成员记录 ID，平台工作区不传 */
  memberId?: string
  /** 租户工作区传成员版本号，平台工作区传用户版本号 */
  memberVersion: number
}

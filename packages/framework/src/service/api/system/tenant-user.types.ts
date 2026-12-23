import type { CommonStatus, UserGender } from '@panova/framework/enums'
import type { PageParams, StatusSearchValue } from '@panova/framework/service/types'

/**
 * 租户成员接口返回的数据，字段与后端 `SysTenantUserProfileVO` 一一对应
 * 数据来自 `POST /sys/tenant-user/user-page`
 * `memberStatus` 是成员在本租户的启停状态，列表操作和筛选都以它为准
 * `userStatus` 是用户的全局状态，`phone` 和 `email` 的敏感部分已由后端隐藏
 */
export interface TenantUserProfileResult {
  /** 移除、启停和重置密码使用成员关系 ID，不使用 userId */
  id: string
  tenantId: string
  userId: string
  account?: string
  nickname?: string
  realName?: string
  /** 已脱敏邮箱 */
  email?: string
  /** 已脱敏手机号 */
  phone?: string
  avatar?: string
  gender?: UserGender
  /** 用户全局状态（sys_user.status） */
  userStatus?: CommonStatus
  /** 成员在本租户状态（sys_tenant_user.status），列表启停 / 筛选以此为准 */
  memberStatus: CommonStatus
  lastLoginTime?: string
  /** 加入租户时间 */
  joinedAt?: string
}

/**
 * 租户成员表格行：在接口返回的成员资料上增加 `status`，其值等于 `memberStatus`，
 * 让 DataTable 列和 useStatusAction 都能沿用全站统一的 status 字段
 */
export interface TenantUserRow extends TenantUserProfileResult {
  status: CommonStatus
}

/**
 * 租户成员管理搜索字段：account / nickname / realName 模糊匹配，phone 精确匹配，
 * `status` 是成员的启停状态；`tenantId` 和分页参数由请求层统一加入
 */
export type TenantUserSearchParams = Pick<TenantUserProfileResult, 'account' | 'nickname' | 'realName' | 'phone'> & {
  status?: StatusSearchValue
}

/** 租户成员分页查询参数，包含搜索条件、分页信息和必填的 `tenantId` */
export type TenantUserSearchPageParams = TenantUserSearchParams & PageParams & { tenantId: string }

/** 加入租户成员参数：把已有的启用账号加入租户，不会创建新账号 */
export type TenantUserAddParams = Pick<TenantUserProfileResult, 'tenantId' | 'userId'>

/**
 * 重置租户成员密码参数
 * `id` 是成员关系 id（`TenantUserRow.id`），不是 userId；`newPassword` 提交 SHA-256 摘要
 * 凭据全局唯一，重置后该账号在平台和所有租户都要用新密码重新登录
 */
export type TenantUserResetPasswordParams = Pick<TenantUserProfileResult, 'id'> & {
  newPassword: string
}

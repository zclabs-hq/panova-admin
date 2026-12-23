import type { CommonStatus } from '@panova/framework/enums'
import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { IdentityStatusResult } from './profile.types'
import type { IdentityType } from './setting.types'
import type {
  PlatformUserCreateParams,
  PlatformUserPageParams,
  PlatformUserRoleUpdateParams,
  PlatformUserTenantResult,
  SysUserResult,
  UserContextOptionsResult,
  UserContextResult,
  UserContextUpdateParams,
  UserCreateParams,
  UserJoinParams,
  UserLoginLockResult,
  UserPageParams,
  UserResetPasswordParams,
  UserUpdateParams,
} from './user.types'
import { COMMON_STATUS } from '@panova/framework/enums'
import { http } from '@panova/framework/service/request'

// 用户的后端接口，含平台用户和用户归属设置（角色、组织、部门、岗位）

/**
 * 分页查询用户列表
 *
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 用户行数据分页结果
 */
export function fetchUserPage(data: UserPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<SysUserResult>>('/sys/user/page', data, { signal: context?.signal })
}

/**
 * 分页查询全部账号，可按用户范围只查平台用户或非平台用户
 *
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 用户行数据分页结果
 */
export function fetchPlatformUserPage(data: PlatformUserPageParams, context?: FetchRequestContext) {
  const { columnFilters, ...query } = data

  for (const { id, value } of columnFilters ?? []) {
    if ((id === 'account' || id === 'realName' || id === 'nickname') && typeof value === 'string') {
      query[id] = value
    }
    else if (id === 'status' && Array.isArray(value)) {
      // 两种状态都勾选等同于不追加状态约束，单选必须保留数字 0
      const statuses = new Set(value.map(Number).filter(status => status === COMMON_STATUS.DISABLED || status === COMMON_STATUS.ENABLED))

      if (statuses.size === 1) {
        query.status = statuses.has(COMMON_STATUS.ENABLED)
          ? `${COMMON_STATUS.ENABLED}`
          : `${COMMON_STATUS.DISABLED}`
      }
    }
  }
  return http.post<PageResult<SysUserResult>>('/sys/platform-user/page', query, { signal: context?.signal })
}

/**
 * 查看某用户已加入的租户（仅平台工作区）
 *
 * @param id 用户 ID
 * @returns 该账号已加入的租户列表
 */
export function fetchPlatformUserTenants(id: string) {
  return http.get<PlatformUserTenantResult[]>(`/sys/platform-user/${id}/tenants`)
}

/**
 * 创建平台用户并在同一事务中保存平台角色
 *
 * @param data 新增平台用户时填写的字段
 * @returns 新建平台用户的 ID
 */
export function fetchPlatformUserCreate(data: PlatformUserCreateParams) {
  return http.post<string>('/sys/platform-user', data)
}

/**
 * 全量保存指定用户的平台角色，不影响该账号的租户角色
 *
 * @param id 要保存的平台用户 ID
 * @param data 编辑平台用户时提交的字段
 * @returns 保存后的用户版本号
 */
export function fetchPlatformUserRolesUpdate(id: string, data: PlatformUserRoleUpdateParams) {
  return http.put<number>(`/sys/platform-user/${id}/roles`, data)
}

/**
 * 获取用户详情
 *
 * @param id 要查询的用户 ID
 * @returns 用户行数据
 */
export function fetchUserById(id: string) {
  return http.get<SysUserResult>(`/sys/user/${id}`)
}

/**
 * 查询指定用户账号、邮箱和手机号的验证状态
 *
 * @param id 用户 ID
 * @returns 各登录方式的状态，邮箱和手机号为掩码
 */
export function fetchUserIdentities(id: string) {
  return http.get<IdentityStatusResult[]>(`/sys/user/${id}/identities`)
}

/**
 * 解除用户已验证的邮箱或手机号；联系方式保留，之后显示为未验证
 *
 * @param id 用户 ID
 * @param identityType 邮箱或手机号
 */
export function fetchUserIdentityRemove(id: string, identityType: IdentityType) {
  return http.delete<null>(`/sys/user/${id}/identities/${identityType}`)
}

/**
 * 获取指定用户已保存的角色、组织、部门和岗位
 *
 * @param id 要查询的用户 ID
 * @returns 用户当前的角色、组织、部门和岗位
 */
export function fetchUserContext(id: string) {
  return http.get<UserContextResult>(`/sys/user/${id}/context`)
}

/**
 * 获取用户归属设置中可以选择的角色、组织、部门和岗位
 *
 * @returns 可以分配给用户的角色、组织、部门和岗位
 */
export function fetchUserContextOptions() {
  return http.get<UserContextOptionsResult>('/sys/user/context/options')
}

/**
 * 更新指定用户的角色、组织、部门和岗位
 *
 * @param id 要保存的用户 ID
 * @param data 编辑用户时提交的字段
 * @returns 更新后的成员或平台账号版本号
 */
export function fetchUserContextUpdate(id: string, data: UserContextUpdateParams) {
  return http.put<number>(`/sys/user/${id}/context`, data)
}

/**
 * 创建用户
 *
 * @param data 新增用户时填写的字段
 * @returns 用户创建结果
 */
export function fetchUserCreate(data: UserCreateParams) {
  return http.post('/sys/user', data)
}

/**
 * 按登录账号提交加入当前租户的邀请，受邀人接受后才成为成员
 *
 * @param data 包含对方登录账号的邀请请求
 * @returns 请求提交结果
 */
export function fetchUserJoin(data: UserJoinParams) {
  return http.post('/sys/user/join', data)
}

/**
 * 更新用户
 *
 * @param data 编辑用户时提交的字段
 * @returns 用户更新结果
 */
export function fetchUserUpdate(data: UserUpdateParams) {
  return http.put('/sys/user', data)
}

/**
 * 批量删除用户
 * 单删时传一个 id 的数组
 *
 * @param ids 要批量删除的用户 ID
 * @returns 用户删除结果
 */
export function fetchUserDelete(ids: string[]) {
  return http.delete('/sys/user', { data: ids })
}

/**
 * 重置用户密码：PUT /sys/user/{id}/password/reset
 *
 * @param params 新密码和版本号等重置参数
 * @returns 密码重置结果
 */
export function fetchUserResetPassword(params: UserResetPasswordParams) {
  return http.put(`/sys/user/${params.id}/password/reset`, {
    newPassword: params.newPassword,
  })
}

/**
 * 查询用户账号、邮箱和手机号各自的连续失败次数与剩余锁定时长，只在平台后台使用
 *
 * @param id 用户 ID
 * @returns 各登录方式的锁定状态，依次为账号、邮箱、手机号
 */
export function fetchUserLoginLocks(id: string) {
  return http.get<UserLoginLockResult[]>(`/sys/user/${id}/login-locks`)
}

/**
 * 解除用户的登录锁定，连续失败次数一并清零，只在平台后台使用
 *
 * @param id 用户 ID
 */
export function fetchUserLoginUnlock(id: string) {
  return http.delete<null>(`/sys/user/${id}/login-locks`)
}

/**
 * 切换用户状态：PATCH /sys/user/{id}/status
 *
 * @param id 要保存的用户 ID
 * @param status 用户的新状态
 * @returns 用户状态更新结果
 */
export function fetchUserToggleStatus(id: string, status: CommonStatus) {
  return http.patch(`/sys/user/${id}/status`, { status })
}

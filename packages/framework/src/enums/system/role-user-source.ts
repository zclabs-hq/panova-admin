import type { RoleUserSourceType } from '../generated'
import { ROLE_USER_SOURCE_TYPE } from '../generated'

/**
 * 是否为手动分配来源（仅此类关系允许在角色页解除）
 *
 * @param sourceType 角色与用户的关联来源
 * @returns 手动分配返回 true，继承或其他来源返回 false
 */
export function isRoleUserSourceManual(sourceType?: RoleUserSourceType | number | string): boolean {
  return Number(sourceType) === ROLE_USER_SOURCE_TYPE.MANUAL
}

/**
 * 是否为岗位继承来源
 *
 * @param sourceType 角色与用户的关联来源
 * @returns 是否为岗位继承来源
 */
export function isRoleUserSourcePosition(sourceType?: RoleUserSourceType | number | string): boolean {
  return Number(sourceType) === ROLE_USER_SOURCE_TYPE.POSITION
}

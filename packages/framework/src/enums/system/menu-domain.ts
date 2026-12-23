import { WORKSPACE_TYPE } from '../generated'

/**
 * 判断菜单是否可以分配给平台后台
 *
 * 一个菜单可以同时用于多个后台，因此参数是数组，不是单个数字
 *
 * @param domains 数字列表
 * @returns 可以分配给平台后台时返回 true
 */
function isPlatformAssignable(domains: number[]): boolean {
  return domains.includes(WORKSPACE_TYPE.PLATFORM)
}

/**
 * 判断菜单是否可以分配给租户后台
 *
 * @param domains 数字列表
 * @returns 可以分配给租户后台时返回 true
 */
export function isTenantAssignable(domains: number[]): boolean {
  return domains.includes(WORKSPACE_TYPE.TENANT)
}

/**
 * 判断菜单是否同时用于平台后台和租户后台
 *
 * 这类菜单通常是两个后台都要用的基础功能，例如字典和基础权限
 *
 * @param domains 数字列表
 * @returns 两个后台都能使用时返回 true
 */
export function isCrossDomain(domains: number[]): boolean {
  return isPlatformAssignable(domains) && isTenantAssignable(domains)
}

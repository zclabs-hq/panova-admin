import { pluginRows } from './client.mjs'

export const TENANT_SCENARIO_PERMISSION_REQUIREMENTS = [
  { method: 'POST', path: '/sys/org/tree', permission: 'sys:org:tree' },
  { method: 'POST', path: '/sys/org', permission: 'sys:org:create' },
  { method: 'GET', path: '/sys/dept/tree', permission: 'sys:dept:tree' },
  { method: 'POST', path: '/sys/dept', permission: 'sys:dept:create' },
  { method: 'POST', path: '/sys/position/page', permission: 'sys:position:page' },
  { method: 'POST', path: '/sys/position', permission: 'sys:position:create' },
  { method: 'PUT', path: '/sys/dept/position', permission: 'sys:dept:position:assign' },
  { method: 'POST', path: '/sys/role/page', permission: 'sys:role:page' },
  { method: 'POST', path: '/sys/role', permission: 'sys:role:create' },
  { method: 'PUT', path: '/sys/role/menu', permission: 'sys:role:menu:assign' },
  { method: 'PUT', path: '/sys/user/{userId}/context', permission: 'sys:user:context:update' },
  { method: 'GET', path: '/sys/user/role/{userId}/roles', permission: 'sys:user:role:list' },
  { method: 'PUT', path: '/sys/user/role/{roleId}/users', permission: 'sys:role:user:assign' },
  ...pluginRows('tenant-permissions.json'),
]

/** 通用 CRUD Controller 通过路径前缀动态检查的权限，必须全部登记到菜单权限目录 */
const GENERIC_CRUD_PERMISSION_REQUIREMENTS = [
  'sys:user',
  'sys:role',
  'sys:position',
  'sys:dict',
  'sys:dict:item',
  'sys:tenant',
  'sys:tenant-plan',
  ...TENANT_SCENARIO_PERMISSION_REQUIREMENTS.flatMap(item => item.crudPrefix ? [item.crudPrefix] : []),
].flatMap(prefix => ['page', 'detail', 'create', 'update', 'delete'].map(action => `${prefix}:${action}`))

/**
 * 返回导入租户场景所缺少的接口权限
 *
 * @param {unknown} permissions 当前用户或菜单目录中的权限码
 */
export function findMissingTenantScenarioPermissions(permissions) {
  const granted = new Set(Array.isArray(permissions) ? permissions.filter(item => typeof item === 'string') : [])
  if (granted.has('*')) {
    return []
  }
  return TENANT_SCENARIO_PERMISSION_REQUIREMENTS
    .filter(requirement => !granted.has(requirement.permission))
}

/**
 * 返回通用 CRUD Controller 会检查、但菜单目录没有登记的权限
 *
 * @param {unknown} permissions 当前用户或菜单目录中的权限码
 */
export function findMissingGenericCrudPermissions(permissions) {
  const granted = new Set(Array.isArray(permissions) ? permissions.filter(item => typeof item === 'string') : [])
  return GENERIC_CRUD_PERMISSION_REQUIREMENTS.filter(permission => !granted.has(permission))
}

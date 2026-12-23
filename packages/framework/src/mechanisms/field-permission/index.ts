import type { TableCustomFieldResult, TableFieldPermissionsResult } from '@panova/framework/service/api'
import { FIELD_PERMISSION_LEVEL } from '@panova/framework/enums'

/** 自定义字段在字段权限分组中的统一前缀 */
export const CUSTOM_FIELD_PERMISSION_PREFIX = 'ext.'

/**
 * 组装自定义字段权限键
 * @param fieldKey 自定义字段键
 */
export function customFieldPermissionKey(fieldKey: string): string {
  return `${CUSTOM_FIELD_PERMISSION_PREFIX}${fieldKey}`
}

/** 按字段键查询当前生效的权限 */
export type IndexedTableFieldPermissions = ReadonlyMap<string, FIELD_PERMISSION_LEVEL>

/** 权限尚未就绪时不显示任何受控字段 */
export const EMPTY_INVALID_FIELD_PERMISSIONS: IndexedTableFieldPermissions = new Map()

/**
 * 三个分组必须互斥，并覆盖所有固定受控字段和可见的受控自定义字段
 * @param raw 服务端返回的权限分组
 * @param requiredKeys 页面依赖的固定受控字段
 * @param defs 当前表格可见的自定义字段
 */
export function indexTableFieldPermissions(
  raw: Nullable<TableFieldPermissionsResult> | undefined,
  requiredKeys: readonly string[],
  defs: readonly TableCustomFieldResult[],
): IndexedTableFieldPermissions | undefined {
  if (!raw || !Array.isArray(defs))
    return

  const levels = new Map<string, FIELD_PERMISSION_LEVEL>()

  const groups: [string[], FIELD_PERMISSION_LEVEL][] = [
    [raw.editable, FIELD_PERMISSION_LEVEL.EDITABLE],
    [raw.readOnly, FIELD_PERMISSION_LEVEL.READ_ONLY],
    [raw.hidden, FIELD_PERMISSION_LEVEL.HIDDEN],
  ]

  for (const [keys, level] of groups) {
    if (!Array.isArray(keys))
      return
    for (const key of keys) {
      if (typeof key !== 'string' || !key.trim() || levels.has(key))
        return
      levels.set(key, level)
    }
  }

  if (requiredKeys.some(key => !levels.has(key)))
    return

  for (const def of defs) {
    const key = customFieldPermissionKey(def.fieldKey)

    if (def.permissionControlled !== levels.has(key) || levels.get(key) === FIELD_PERMISSION_LEVEL.HIDDEN)
      return
  }
  return levels
}

/**
 * 仅允许明确可写的受控字段
 * @param indexed 生效权限
 * @param fieldKey 受控字段键
 */
export function isFieldEditable(indexed: IndexedTableFieldPermissions | undefined, fieldKey: string): boolean {
  return indexed?.get(fieldKey) === FIELD_PERMISSION_LEVEL.EDITABLE
}

/**
 * 未开启字段权限的自定义字段沿用原有表单规则
 * @param def 字段定义
 * @param indexed 生效权限
 */
export function isCustomFieldEditable(def: TableCustomFieldResult, indexed?: IndexedTableFieldPermissions): boolean {
  return !def.permissionControlled || isFieldEditable(indexed, customFieldPermissionKey(def.fieldKey))
}

/**
 * 判断字段是否只读
 * @param indexed 生效权限
 * @param fieldKey 受控字段键
 */
export function isFieldReadOnly(indexed: IndexedTableFieldPermissions | undefined, fieldKey: string): boolean {
  return indexed?.get(fieldKey) === FIELD_PERMISSION_LEVEL.READ_ONLY
}

/**
 * 受控字段未返回权限时也要隐藏
 * @param indexed 生效权限
 * @param fieldKey 受控字段键
 */
export function isFieldHidden(indexed: IndexedTableFieldPermissions | undefined, fieldKey: string): boolean {
  return !isFieldEditable(indexed, fieldKey) && !isFieldReadOnly(indexed, fieldKey)
}

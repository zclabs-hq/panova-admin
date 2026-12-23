import type { IndexedTableFieldPermissions } from '@panova/framework/mechanisms/field-permission'
import type { TableCustomFieldResult } from '@panova/framework/service/api'
import { CUSTOM_FIELD_TYPE } from '@panova/framework/enums'
import { isCustomFieldEditable } from '@panova/framework/mechanisms/field-permission'

/**
 * 为当前可编辑的必填布尔扩展字段补齐默认 false，让页面显示「否」的开关能够直接提交
 *
 * @param values 已有扩展字段值
 * @param defs 当前可见的自定义字段定义
 * @param fieldPermissions 当前表格生效的字段权限索引；未传时仅对未开启权限管控的字段补默认值
 * @returns 补齐默认布尔值后的扩展字段；无需补齐且已有对象时原样返回以保留引用
 */
export function withRequiredBooleanDefaults(
  values: Record<string, unknown> | undefined,
  defs: readonly TableCustomFieldResult[] = [],
  fieldPermissions?: IndexedTableFieldPermissions,
): Record<string, unknown> {
  let patch: Record<string, unknown> | undefined

  for (const def of defs) {
    const editable = isCustomFieldEditable(def, fieldPermissions)

    if (editable && def.fieldType === CUSTOM_FIELD_TYPE.BOOLEAN && def.required && values?.[def.fieldKey] == null) {
      patch ??= {}
      patch[def.fieldKey] = false
    }
  }

  if (!patch) {
    return values ?? {}
  }

  return {
    ...values,
    ...patch,
  }
}

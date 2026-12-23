import type { CommonStatus } from '@panova/framework/enums'
import type { SysMenuResult, TenantMenuOverrideParams } from '@panova/framework/service/api'
import { isPresent, toOptionalText } from '@panova/utils/value'

/** 菜单显示配置表单值；名称、图标及排序留空时恢复平台默认 */
export interface MenuOverrideFormValues {
  /** 菜单显示名称 */
  displayName: string
  /** 菜单图标 */
  iconOverride: string
  /** 菜单排序 */
  sortOverride: number | null
  /** 菜单可见性 */
  visible: CommonStatus
}

/**
 * 编辑抽屉打开时，用当前菜单的覆写值回填表单
 *
 * @param row 当前菜单的显示配置记录（含平台原值与租户覆写值）
 * @returns 表单初始值
 */
export function pickOverrideForm(row: SysMenuResult): MenuOverrideFormValues {
  const tenantMenu = row.tenantMenu

  return {
    displayName: tenantMenu?.displayName ?? '',
    iconOverride: tenantMenu?.iconOverride ?? '',
    sortOverride: isPresent(tenantMenu?.sortOverride)
      ? tenantMenu.sortOverride
      : null,
    visible: tenantMenu?.visible ?? row.visible ?? 1,
  }
}

/**
 * 提交前把表单值转成覆写入参，附带租户菜单关系 ID 与版本号
 * 空串或空排序转成 undefined，让后端清除覆写并恢复平台默认
 *
 * @param row        当前菜单的显示配置记录
 * @param tenantMenu 租户菜单关系记录
 * @param value      表单值
 * @returns 覆写接口入参
 */
export function buildOverrideParams(
  row: SysMenuResult,
  tenantMenu: NonNullable<SysMenuResult['tenantMenu']>,
  value: MenuOverrideFormValues,
): TenantMenuOverrideParams {
  return {
    menuId: row.id,
    displayName: toOptionalText(value.displayName),
    iconOverride: toOptionalText(value.iconOverride),
    sortOverride: value.sortOverride ?? undefined,
    visible: value.visible,
    id: tenantMenu.id,
    version: tenantMenu.version,
  }
}

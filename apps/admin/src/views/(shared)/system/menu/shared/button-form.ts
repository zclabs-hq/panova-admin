import type { MenuCreateParams, MenuUpdateParams, SysMenuResult } from '@panova/framework/service/api'
import { COMMON_STATUS, isMenuPage, MENU_TYPE, WORKSPACE_TYPE } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { t } from '@panova/framework/locales'
import { getKeys } from '@panova/utils/object'
import { pick } from 'es-toolkit'
import { z } from 'zod'
import { normalizeMenuDomains } from './menu-domain'

/** 菜单按钮新增和编辑表单的字段约束 */
export const buttonFormSchema = z.object({
  name: z.string(),
  permission: z.string(),
  sort: z.number(),
  domains: z.array(z.number()),
  status: commonStatusField,
})

/** 按钮表单字段类型 */
export type ButtonFormValues = z.infer<typeof buttonFormSchema>

/** 按钮表单的默认值 */
const defaultButtonForm: ButtonFormValues = {
  name: '',
  permission: '',
  sort: 0,
  domains: [WORKSPACE_TYPE.TENANT],
  status: COMMON_STATUS.ENABLED,
}

/** 编辑回显允许读取的按钮字段 */
const buttonKeys = getKeys(defaultButtonForm)

/**
 * 按钮可用范围为空时默认只在租户后台可用
 *
 * @param domains 原始范围值，空值按空数组处理
 * @returns 去重后的可用范围；没有值时默认仅租户可用
 */
export function normalizeButtonDomains(domains: Nullish<number[]>): number[] {
  const normalized = normalizeMenuDomains(domains)

  return normalized.length > 0
    ? normalized
    : [WORKSPACE_TYPE.TENANT]
}

/**
 * 按钮平台域受父菜单限制，租户域可独立授予，结果为空时使用父菜单范围
 *
 * @param domains 表单选择的按钮可用范围
 * @param parentDomains 父菜单的可用范围
 * @returns 去除父菜单不具备的平台域后的按钮可用范围
 */
function constrainButtonDomains(domains: Nullish<number[]>, parentDomains: Nullish<number[]>): number[] {
  const parent = normalizeButtonDomains(parentDomains)

  const selected = normalizeMenuDomains(domains)

  // 父菜单没有平台域时，剔除按钮上的平台域
  // 租户域不受父菜单限制，平台专属页中的共享操作也可授予租户管理员
  const constrained = parent.includes(WORKSPACE_TYPE.PLATFORM)
    ? selected
    : selected.filter(domain => domain !== WORKSPACE_TYPE.PLATFORM)

  return constrained.length > 0
    ? constrained
    : parent
}

/**
 * 按钮必须属于某个菜单；上级不是菜单时不允许提交
 *
 * @param parent 待校验的父节点
 * @returns 校验通过的父菜单节点，非菜单节点直接抛错
 */
function requireButtonParent(parent: Nullable<SysMenuResult>): SysMenuResult {
  if (!parent || !isMenuPage(parent.type)) {
    throw new Error(t('page.system.menu.buttonParentRequired'))
  }
  return parent
}

/**
 * 创建新增按钮表单默认值
 *
 * @returns 全部字段为初始值的表单对象
 */
export function createDefaultButtonForm(): ButtonFormValues {
  return { ...defaultButtonForm }
}

/**
 * 编辑时把按钮信息填入表单，缺少的字段使用默认值
 *
 * @param row 当前编辑的按钮行
 * @returns 可直接回显到表单的字段值
 */
export function pickButtonForm(row: SysMenuResult): ButtonFormValues {
  return {
    ...defaultButtonForm,
    ...pick(row, buttonKeys),
    domains: normalizeButtonDomains(row.domains),
  }
}

/**
 * 生成新增按钮接口参数；父菜单不含平台域时移除按钮的平台域，租户域不受限制
 *
 * @param value 表单提交值
 * @param parent 按钮归属的父菜单，必须是菜单节点，否则抛错
 * @returns 新增按钮接口入参
 */
export function buildButtonCreateParams(
  value: ButtonFormValues,
  parent: Nullable<SysMenuResult>,
): MenuCreateParams {
  const menu = requireButtonParent(parent)

  return {
    ...value,
    parentId: menu.id,
    type: MENU_TYPE.BUTTON,
    visible: COMMON_STATUS.ENABLED,
    domains: constrainButtonDomains(value.domains, menu.domains),
  }
}

/**
 * 生成编辑按钮接口参数；父菜单不含平台域时移除按钮的平台域，租户域不受限制
 *
 * @param row 编辑前的按钮行，提供 id 与乐观锁 version
 * @param value 表单提交值
 * @param parent 按钮归属的父菜单，必须是菜单节点，否则抛错
 * @returns 编辑按钮接口入参，含 id 与乐观锁 version
 */
export function buildButtonUpdateParams(
  row: SysMenuResult,
  value: ButtonFormValues,
  parent: Nullable<SysMenuResult>,
): MenuUpdateParams {
  return {
    ...buildButtonCreateParams(value, parent),
    ...withVersion(row),
  }
}

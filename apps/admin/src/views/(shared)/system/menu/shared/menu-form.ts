import type { MenuCreateParams, MenuUpdateParams, SysMenuResult } from '@panova/framework/service/api'
import { COMMON_STATUS, isMenuPage, MENU_TYPE, WORKSPACE_TYPE } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { getKeys } from '@panova/utils/object'
import { flattenTree } from '@panova/utils/tree'
import { pick } from 'es-toolkit'
import { z } from 'zod'
import { normalizeMenuDomains } from './menu-domain'

/** 树展平后的行：携带缩进层级与子节点标记，用于树表渲染 */
export interface FlatMenuNode {
  node: SysMenuResult
  level: number
  hasChildren: boolean
}

/**
 * 将菜单树展平为一维数组，仅对 expanded 集合中的节点下钻子树
 *
 * @param nodes 完整的菜单树
 * @param expanded 已展开节点的 id 集合，不在集合中的节点不展开子树
 * @returns 树表渲染用的扁平行列表
 */
export function flattenMenuTree(nodes: SysMenuResult[], expanded: Set<string>): FlatMenuNode[] {
  return flattenTree<SysMenuResult, FlatMenuNode>(
    nodes,
    (node, { level, hasChildren }) => ({ node, level, hasChildren }),
    {
      shouldDescend: node => expanded.has(node.id),
    },
  )
}

/** 目录与页面菜单共用的表单字段结构 */
export const menuFormSchema = z.object({
  name: z.string(),
  // 表单中的 `type` 使用数字，界面只允许选择目录或菜单
  type: z.number(),
  sort: z.number(),
  status: commonStatusField,
  i18nKey: z.string(),
  groupLabel: z.string(),
  pluginId: z.string(),
  icon: z.string(),
  routeName: z.string(),
  routePath: z.string(),
  component: z.string(),
  linkUrl: z.string(),
  iframeUrl: z.string(),
  visible: z.literal([COMMON_STATUS.DISABLED, COMMON_STATUS.ENABLED]),
  keepAlive: z.literal([COMMON_STATUS.DISABLED, COMMON_STATUS.ENABLED]),
  domains: z.array(z.number()),
})

/** 目录 / 菜单表单字段类型 */
export type MenuFormValues = z.infer<typeof menuFormSchema>

/** 新增菜单时的表单默认值 */
const defaultMenuForm: MenuFormValues = {
  name: '',
  type: MENU_TYPE.MENU,
  sort: 0,
  status: COMMON_STATUS.ENABLED,
  i18nKey: '',
  groupLabel: '',
  pluginId: '',
  icon: '',
  routeName: '',
  routePath: '',
  component: '',
  linkUrl: '',
  iframeUrl: '',
  visible: COMMON_STATUS.ENABLED,
  keepAlive: COMMON_STATUS.ENABLED,
  domains: [WORKSPACE_TYPE.TENANT],
}

/** 编辑时需要填入表单的字段名，模块加载时只生成一次 */
const menuKeys = getKeys(defaultMenuForm)

/**
 * 新增目录 / 菜单的空表单；具体是目录还是菜单由调用处按场景覆盖 type
 *
 * @returns 全部字段为初始值的表单对象
 */
export function createDefaultMenuForm(): MenuFormValues {
  return { ...defaultMenuForm }
}

/**
 * 编辑时把菜单信息填入表单，缺少的字段使用默认值
 *
 * @param row 当前编辑的目录或菜单行
 * @returns 可直接填入表单的字段值，domains 已去重并补上默认范围
 */
export function pickMenuForm(row: SysMenuResult): MenuFormValues {
  return {
    ...defaultMenuForm,
    ...pick(row, menuKeys),
    pluginId: row.pluginId ?? '',
    domains: normalizeMenuDomains(row.domains),
  }
}

/**
 * 生成新增目录 / 菜单接口参数；切回目录时会清掉所有只属于菜单的配置
 *
 * @param value 表单提交值
 * @param parent 上级节点，null 表示新增一级菜单；只有一级菜单提交 groupLabel
 * @returns 新增目录/菜单接口入参
 */
export function buildMenuCreateParams(
  value: MenuFormValues,
  parent: Nullable<SysMenuResult>,
): MenuCreateParams {
  const treatAsMenu = isMenuPage(value.type)

  const isRoot = parent === null

  return {
    ...value,
    parentId: parent?.id,
    groupLabel: isRoot ? value.groupLabel : undefined,
    pluginId: value.pluginId.trim(),
    component: treatAsMenu ? value.component : undefined,
    linkUrl: treatAsMenu ? value.linkUrl : undefined,
    iframeUrl: treatAsMenu ? value.iframeUrl : undefined,
    keepAlive: treatAsMenu ? value.keepAlive : COMMON_STATUS.DISABLED,
    domains: normalizeMenuDomains(value.domains),
  }
}

/**
 * 生成编辑目录或菜单的接口参数，包含记录 ID 和版本号
 *
 * @param row 编辑前的菜单行，提供 id 与乐观锁 version
 * @param value 表单提交值
 * @param parent 上级节点，null 表示一级菜单
 * @returns 编辑目录/菜单接口入参，含 id 与乐观锁 version
 */
export function buildMenuUpdateParams(
  row: SysMenuResult,
  value: MenuFormValues,
  parent: Nullable<SysMenuResult>,
): MenuUpdateParams {
  return {
    ...buildMenuCreateParams(value, parent),
    ...withVersion(row),
  }
}

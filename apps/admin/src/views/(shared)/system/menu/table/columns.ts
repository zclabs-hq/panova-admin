import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
// 可用范围徽章文案需要插值参数，签名与 vue-i18n 的 t 保持兼容
import type { I18nFn } from '@panova/framework/locales'
import type { SysMenuResult } from '@panova/framework/service/api'
import type { VNode } from 'vue'
import type { FlatMenuNode } from '../shared/menu-form'
import { actionsColumn } from '@panova/framework/components/data-table'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { toDisplayText } from '@panova/utils/display'
import { h } from 'vue'
import {
  getMenuDomainBadgeClass,
  getMenuDomainLabelKey,
} from '../composables/useMenuDomainEdit'
import { normalizeMenuDomains } from '../shared/menu-domain'

/**
 * 渲染可用范围徽章列表，租户树和平台树共用同一套展示
 *
 * @param t i18n 翻译函数，徽章缩写和悬浮完整名都取自它
 * @param domains 菜单的可用范围，空值渲染为空列表
 * @returns 徽章列表的虚拟节点
 */
function renderMenuDomainBadges(
  t: I18nFn,
  domains: Nullish<number[]>,
) {
  return h(
    'div',
    { class: 'row-center gap-1' },
    normalizeMenuDomains(domains).map(domain =>
      h(
        'span',
        {
          key: domain,
          class: [
            BADGE_BASE_CLASS,
            getMenuDomainBadgeClass(domain),
          ],
        },
        t(getMenuDomainLabelKey(domain), { value: domain }),
      ),
    ),
  )
}

// 操作列按图标个数定宽：每个紧凑图标按钮约 24.5px，按钮间距 3.5px，再加单元格左右内边距
/** 编辑、启停、删除，租户侧再加覆写，最多四个图标 */
const ACTIONS_WIDTH = 140

/** 树表操作列：新增下级或新增按钮带文字，后接三个图标，租户侧超出时最后一个换成更多菜单 */
const TREE_ACTIONS_WIDTH = 170

/** 租户侧多一个覆写图标 */
const TREE_ACTIONS_WITH_OVERRIDE_WIDTH = 198

/** 不属于当前可用范围的行降低不透明度，层级仍然可读 */
export const MENU_DIMMED_CLASS = 'opacity-40'

/**
 * 创建菜单树表格列；名称、路由、下级与按钮列由组件插槽渲染
 *
 * @param t i18n 翻译函数，列头文案取自它
 * @param options 列配置
 * @param options.showDomains 为 false 时省略可用范围列
 * 可用范围是平台侧概念，租户工作区不展示
 * @param options.withOverride 为 true 时操作列多留一个覆写图标的宽度
 * @param options.isDimmed 判断菜单行是否因不在当前范围而变淡
 * @param options.menuName 取菜单显示名称，多语言 Key 有翻译时用译文
 * @param options.statusDict 启停状态字典
 * @returns 菜单树表格列配置
 */
export function createInlineMenuTreeColumns(
  t: I18nFn,
  options: {
    showDomains?: boolean
    withOverride?: boolean
    isDimmed?: (node: SysMenuResult) => boolean
    menuName: (menu: SysMenuResult) => string
    statusDict: UseDictReturn
  },
): DataTableColumn<FlatMenuNode>[] {
  /**
   * 变淡的行给单元格内容套一层降透明度的容器
   * @param node 当前菜单行
   * @param content 单元格原本的内容
   */
  const dimmable = (node: SysMenuResult, content: VNode) =>
    h('div', {
      class: options.isDimmed?.(node)
        ? MENU_DIMMED_CLASS
        : undefined,
    }, [content])

  const columns: DataTableColumn<FlatMenuNode>[] = [
    {
      id: 'name',
      header: t('page.system.menu.name'),
      accessorFn: row => options.menuName(row.node),
      size: 220,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    {
      id: 'routePath',
      header: t('page.system.menu.routePath'),
      accessorFn: row => row.node.routePath,
      size: 180,
      meta: { align: 'left', headerAlign: 'center' },
    },
    {
      id: 'component',
      header: t('page.system.menu.component'),
      accessorFn: row => row.node.component,
      size: 180,
      meta: { align: 'left', headerAlign: 'center' },
    },
  ]

  if (options.showDomains ?? true) {
    columns.push({
      id: 'domains',
      header: t('page.system.menu.domainFilterLabel'),
      accessorFn: row => row.node.domains.join(','),
      size: 100,
      cell: ({ row }) => dimmable(row.original.node, renderMenuDomainBadges(t, row.original.node.domains)),
    })
  }

  columns.push(
    {
      id: 'buttonCount',
      header: t('page.system.menu.childrenAndButtons'),
      size: 100,
    },
    {
      id: 'status',
      header: t('common.status'),
      accessorFn: row => row.node.status,
      size: 80,
      cell: ({ row }) => dimmable(row.original.node, renderDictBadge(options.statusDict, row.original.node.status)),
    },
    actionsColumn(t, {
      size: options.withOverride ? TREE_ACTIONS_WITH_OVERRIDE_WIDTH : TREE_ACTIONS_WIDTH,
    }),
  )

  return columns
}

/**
 * 创建行内按钮资源列，管理权限与可用范围列由平台后台配置
 *
 * @param t i18n 翻译函数，列头文案取自它
 * @param options 列配置
 * @param options.showActions 为 false 时省略操作列
 * 只有平台工作区可管理按钮，租户工作区只读
 * @param options.showDomains 为 false 时省略可用范围列
 * 可用范围是平台侧概念，租户工作区不展示
 * @param options.menuName 取按钮显示名称，多语言 Key 有翻译时用译文
 * @param options.statusDict 启停状态字典
 * @returns 行内按钮资源表格列配置
 */
export function createInlineMenuButtonColumns(
  t: I18nFn,
  options: { showActions?: boolean, showDomains?: boolean, menuName: (menu: SysMenuResult) => string, statusDict: UseDictReturn },
): DataTableColumn<SysMenuResult>[] {
  const columns: DataTableColumn<SysMenuResult>[] = [
    {
      id: 'name',
      header: t('page.system.menu.buttonName'),
      accessorFn: row => options.menuName(row),
      size: 120,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', { class: 'font-medium' }, options.menuName(row.original)),
    },
    {
      header: t('page.system.menu.permission'),
      accessorKey: 'permission',
      size: 180,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) =>
        h(
          'span',
          { class: 'block truncate font-mono text-description-muted' },
          toDisplayText(row.original.permission),
        ),
    },
  ]

  if (options.showDomains ?? true) {
    columns.push({
      id: 'domains',
      header: t('page.system.menu.domainFilterLabel'),
      accessorFn: row => row.domains.join(','),
      size: 60,
      cell: ({ row }) => renderMenuDomainBadges(t, row.original.domains),
    })
  }

  columns.push({
    header: t('common.status'),
    accessorKey: 'status',
    size: 60,
    cell: ({ row }) => renderDictBadge(options.statusDict, row.original.status),
  })

  if (options.showActions ?? true) {
    columns.push(actionsColumn(t, { size: ACTIONS_WIDTH }))
  }

  return columns
}

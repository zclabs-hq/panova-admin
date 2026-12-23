import type { SysMenuResult } from '@panova/framework/service/api'
import { useMenuOperate } from './useMenuOperate'
import { useMenuRootList } from './useMenuRootList'
import { useMenuSubtreeTable } from './useMenuSubtreeTable'

export type { FlatMenuNode } from '../shared/menu-form'

/** 菜单页向租户覆写流程暴露的接口 */
export interface MenuOverridePort {
  canOverride: (menu: SysMenuResult) => boolean
  openOverride: (menu: SysMenuResult) => void
}

interface MenuDomainOptions {
  /** 是否显示可用范围筛选 */
  tabs: boolean
  /** 缩小可用范围前是否需要确认 */
  preflight: boolean
}

interface MenuInlineOptions {
  /** 是否在菜单行下展开按钮资源 */
  buttons: boolean
}

interface MenuCapabilities {
  /** 是否允许维护按钮资源；新增按钮另按权限码显示 */
  canManageButtons: boolean
}

interface UseMenuPageOptions {
  /** 可用范围相关行为 */
  domain: MenuDomainOptions
  /** 行内资源展示方式 */
  inline: MenuInlineOptions
  /** 当前入口允许的操作 */
  capabilities: MenuCapabilities
  /** 租户覆写由工作区入口提供，共享层不调用租户接口 */
  override?: MenuOverridePort
}

/**
 * 组合菜单树、按钮资源以及新增、编辑、删除所需的状态和操作
 *
 * @param options 页面入口提供的数据来源和操作能力
 * @returns 菜单树数据、树表状态和页面操作
 */
export function useMenuPage(options: UseMenuPageOptions) {
  /** 完整菜单树数据 */
  const roots = useMenuRootList()

  /** 全宽树表的展开、筛选状态和按钮资源 */
  const subtree = useMenuSubtreeTable(roots.roots, {
    enableDomainTabs: options.domain.tabs,
    enableInlineButtons: options.inline.buttons,
  })

  // 编辑或删除后重拉菜单树，并在完整树中找到上级菜单
  const operate = useMenuOperate({
    roots: roots.roots,
    selectedMenuNode: subtree.selectedMenuNode,
    refreshRoots: roots.refresh,
    syncSelectedMenu: subtree.syncSelectedMenu,
    enableDomainPreflight: options.domain.preflight,
  })

  // 进入页面先获取完整菜单树
  void roots.refresh()

  return {
    domain: options.domain,
    inline: options.inline,
    capabilities: options.capabilities,
    roots,
    subtree,
    operate,
    override: options.override,
  }
}

export type UseMenuPageReturn = ReturnType<typeof useMenuPage>
export type MenuOperateCtx = UseMenuPageReturn['operate']

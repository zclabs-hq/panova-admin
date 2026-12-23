import type { SysMenuResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import type { ButtonFormValues } from '../shared/button-form'
import type { MenuFormValues } from '../shared/menu-form'
import { useDeleteAction, useFormAction, useStatusAction } from '@panova/framework/composables/table-page'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { isMenuDirectory, isMenuPage } from '@panova/framework/enums'
import { fetchMenuById, fetchMenuCreate, fetchMenuDelete, fetchMenuToggleStatus, fetchMenuUpdate } from '@panova/framework/service/api'
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  buildButtonCreateParams,
  buildButtonUpdateParams,
} from '../shared/button-form'
import {
  buildMenuCreateParams,
  buildMenuUpdateParams,
} from '../shared/menu-form'
import { detectDomainNarrow, useMenuDomainEdit } from './useMenuDomainEdit'

interface UseMenuOperateOptions {
  /** 完整菜单树，查找上级菜单和刷新后恢复选择都用它 */
  roots: Ref<SysMenuResult[]>
  /** 当前展开按钮资源的菜单，新增按钮时作为父菜单 */
  selectedMenuNode: Ref<Nullable<SysMenuResult>>
  /** 重新拉取菜单树 */
  refreshRoots: () => Promise<void>
  /** 刷新后用新树中的同 ID 菜单替换展开中的菜单 */
  syncSelectedMenu: (findNode: (id: string) => Nullable<SysMenuResult>) => void
  /** 缩小可用范围前是否需要确认 */
  enableDomainPreflight?: boolean
}

/**
 * 按 ID 在完整菜单树中查找节点
 * @param nodes 当前菜单层级
 * @param id 要查找的菜单 ID
 */
function findMenuNode(nodes: SysMenuResult[], id: string): Nullable<SysMenuResult> {
  for (const node of nodes) {
    if (node.id === id) {
      return node
    }

    const found = findMenuNode(node.children ?? [], id)

    if (found) {
      return found
    }
  }
  return null
}

/**
 * 组合菜单与按钮的增删改、状态切换，并按资源类型刷新受影响区域
 *
 * @param options 页面当前选中的菜单，以及各区域的刷新方法
 * @returns 菜单和按钮的编辑、删除与状态切换操作
 */
export function useMenuOperate(options: UseMenuOperateOptions) {
  const { t } = useI18n()

  const { menuName } = useMenuLabel()

  // 当前菜单的上级节点，由新增或编辑方法写入
  const menuParent = shallowRef<Nullable<SysMenuResult>>(null)

  /** 所有菜单写操作完成后重拉唯一菜单树，并恢复展开按钮资源的菜单 */
  async function refreshTree() {
    await options.refreshRoots()
    options.syncSelectedMenu(id => findMenuNode(options.roots.value, id))
  }

  // 目录和菜单共用新增、编辑抽屉；menuParent 决定保存在哪个父菜单下
  const rawMenuForm = useFormAction<SysMenuResult, MenuFormValues>({
    create: value => fetchMenuCreate(buildMenuCreateParams(value, menuParent.value)),
    update: (row, value) => fetchMenuUpdate(buildMenuUpdateParams(row, value, menuParent.value)),
    onSuccess: refreshTree,
  })

  // 缩小可用范围时先请用户确认，确认后再提交表单
  const domainEdit = useMenuDomainEdit<MenuFormValues>(value => rawMenuForm.handleSubmit(value))

  /**
   * 提交菜单表单；编辑时若缩减了可用范围，先弹确认再真正提交
   *
   * @param value 当前输入或选择的值
   */
  function handleSubmitMenu(value: MenuFormValues) {
    if (options.enableDomainPreflight && rawMenuForm.mode.value === 'edit' && rawMenuForm.row.value) {
      const removed = detectDomainNarrow(rawMenuForm.row.value.domains, value.domains)

      if (removed.length > 0) {
        domainEdit.handleOpenDialog(value, removed)
        return
      }
    }

    void rawMenuForm.handleSubmit(value)
  }

  // 当前按钮所属的父菜单节点，新增或编辑按钮前写入
  const buttonParentMenu = shallowRef<Nullable<SysMenuResult>>(null)

  // 按钮的新增编辑抽屉，父菜单取 buttonParentMenu
  const buttonForm = useFormAction<SysMenuResult, ButtonFormValues>({
    create: value => fetchMenuCreate(buildButtonCreateParams(value, buttonParentMenu.value)),
    update: (row, value) => fetchMenuUpdate(buildButtonUpdateParams(row, value, buttonParentMenu.value)),
    onSuccess: refreshTree,
  })

  // 删除操作：根据删的是一级菜单、按钮还是目录/菜单，只刷新受影响的区域
  const remove = useDeleteAction<SysMenuResult>({
    api: fetchMenuDelete,
    message: row => t('common.deleteConfirm', {
      target: t('common.entity.menu'),
      name: row
        ? menuName(row)
        : '',
    }),
    onSuccess: refreshTree,
  })

  /** 目录、菜单和按钮的启停确认流程 */
  const status = useStatusAction<SysMenuResult>({
    api: (row, newStatus) => fetchMenuToggleStatus(row.id, newStatus),
    name: row => menuName(row),
    onSuccess: refreshTree,
  })

  /**
   * 在完整菜单树中找到目标行的上级菜单
   *
   * @param row 目标菜单或按钮行
   * @returns 上级节点，目标本身是一级菜单时为 null
   */
  function findParentOf(row: SysMenuResult): Nullable<SysMenuResult> {
    return row.parentId
      ? findMenuNode(options.roots.value, row.parentId)
      : null
  }

  /** 新增根菜单 */
  function createRoot() {
    menuParent.value = null
    rawMenuForm.handleOpenCreateSheet()
  }

  /**
   * 只有目录能新增下级；这里再拦一次，避免其他页面误把菜单当成父级
   *
   * @param parent 菜单
   */
  function createSub(parent: SysMenuResult) {
    if (!isMenuDirectory(parent.type)) {
      return
    }
    menuParent.value = parent
    rawMenuForm.handleOpenCreateSheet()
  }

  /**
   * 编辑下级菜单或目录：先找到上级并获取最新详情，再打开弹窗
   *
   * @param row 要编辑的菜单或目录
   */
  async function editNode(row: SysMenuResult) {
    menuParent.value = findParentOf(row)
    await rawMenuForm.handleOpenEditSheetAfterFetch(
      () => fetchMenuById(row.id),
      detail => rawMenuForm.handleOpenEditSheet(detail),
    )
  }

  /**
   * 只有菜单能挂按钮；没有合法父菜单时不打开表单
   *
   * @param menu 按钮所属菜单，不传时使用当前展开按钮资源的菜单
   */
  function createButton(menu?: SysMenuResult) {
    const parent = menu ?? options.selectedMenuNode.value

    if (!parent || !isMenuPage(parent.type)) {
      return
    }
    buttonParentMenu.value = parent
    buttonForm.handleOpenCreateSheet()
  }

  /**
   * 编辑按钮：先拉取最新详情再打开弹层
   *
   * @param row 要编辑的按钮权限
   */
  async function editButton(row: SysMenuResult) {
    buttonParentMenu.value = findParentOf(row)
    await buttonForm.handleOpenEditSheetAfterFetch(
      () => fetchMenuById(row.id),
      detail => buttonForm.handleOpenEditSheet(detail),
    )
  }

  return {
    menu: {
      ...rawMenuForm,
      parent: menuParent,
      handleSubmit: handleSubmitMenu,
      domainConfirm: domainEdit.confirm,
      createRoot,
      createSub,
      editNode,
    },
    button: {
      ...buttonForm,
      parentMenu: buttonParentMenu,
      create: createButton,
      edit: editButton,
    },
    remove,
    status,
  }
}

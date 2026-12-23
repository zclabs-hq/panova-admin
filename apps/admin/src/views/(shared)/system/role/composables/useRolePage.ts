import type { TABLE_KEY } from '@panova/framework/constants'
import type { ROLE_CODE } from '@panova/framework/enums'
import type { SysRoleResult } from '@panova/framework/service/api'
import type { RoleFormValues } from '../shared/role-form'
import { invalidateTableInitializations } from '@panova/framework/composables/table-filter'
import { useDeleteAction, useFormAction, useStatusAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import {
  fetchRoleById,
  fetchRoleCreate,
  fetchRoleDelete,
  fetchRoleToggleStatus,
  fetchRoleUpdate,
} from '@panova/framework/service/api'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildRoleCreateParams, buildRoleUpdateParams } from '../shared/role-form'
import { createRoleColumns } from '../table/columns'
import { useRoleDataRules } from './useRoleDataRules'
import { useRoleFieldRules } from './useRoleFieldRules'
import { useRoleMenuAssign } from './useRoleMenuAssign'
import { useRoleSelectList } from './useRoleSelectList'

/** 角色授权抽屉的页签 */
export type RoleAssignTab = 'menu' | 'dataRule' | 'fieldRule' | 'user'

interface UseRolePageOptions {
  /** 角色列表的列布局身份，平台和工作区分别传入 */
  tableKey: string
  /** 数据权限规则表格的列布局身份 */
  dataRuleTableKey: TABLE_KEY
  /** 当前后台内置管理员的角色编码，选中该角色时数据与字段权限只读展示 */
  builtinRoleCode: ROLE_CODE
}

/**
 * 角色页：全宽角色列表，含新增、编辑、删除，以及授权抽屉里的菜单、数据、字段权限和用户分配
 *
 * @param options 页面入口相关配置
 * @returns 角色列表、增删改、启停操作和授权抽屉的页签状态
 */
export function useRolePage(options: UseRolePageOptions) {
  const { t } = useI18n()

  /** 启停状态字典 */
  const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

  /** 角色分页列表及授权抽屉中的角色 */
  const roleSelectList = useRoleSelectList({
    tableKey: options.tableKey,
    columns: computed(() => createRoleColumns(t, statusDict)),
  })

  /** 菜单授权的加载和保存，页签只负责展示和触发 */
  const menuAssign = useRoleMenuAssign()

  // 授权抽屉打开后显示这个角色的菜单权限、数据权限、字段权限或关联用户
  const activeAssignTab = ref<RoleAssignTab>('menu')

  /**
   * 按当前授权页签惰性提供角色对象，未切到目标页签时返回 null 以延迟加载
   *
   * @param tab 目标授权页签
   * @returns 激活页签匹配时返回选中角色，否则返回 null
   */
  function roleForTab(tab: RoleAssignTab) {
    return computed(() =>
      activeAssignTab.value === tab
        ? roleSelectList.selectedRole.value
        : null,
    )
  }

  /** 当前角色的数据权限规则草稿与保存流程 */
  const dataRules = useRoleDataRules(roleForTab('dataRule'), {
    tableKey: options.dataRuleTableKey,
    builtinRoleCode: options.builtinRoleCode,
  })

  /** 当前角色的字段级权限规则草稿与保存流程 */
  const fieldRules = useRoleFieldRules(roleForTab('fieldRule'), {
    builtinRoleCode: options.builtinRoleCode,
  })

  /** 启停或删除角色后重新获取权限 */
  function refreshRoles() {
    void invalidateTableInitializations()
    return roleSelectList.refresh()
  }

  // 角色新增/编辑抽屉，提交成功后刷新角色列表
  const form = useFormAction<SysRoleResult, RoleFormValues>({
    create: value => fetchRoleCreate(buildRoleCreateParams(value)),
    update: async (row, value) => {
      const params = buildRoleUpdateParams(row, value)

      await fetchRoleUpdate(params)
      if (params.status !== row.status || params.code !== row.code)
        void invalidateTableInitializations()
    },
    onSuccess: roleSelectList.refresh,
  })

  // 角色删除动作，删除成功后刷新角色列表
  const remove = useDeleteAction<SysRoleResult>({
    api: fetchRoleDelete,
    message: row => t('common.deleteConfirm', {
      target: t('common.entity.role'),
      name: row?.name ?? '',
    }),
    onSuccess: refreshRoles,
  })

  // 启用或停用角色前先确认，操作成功后刷新角色列表
  const status = useStatusAction<SysRoleResult>({
    api: (row, nextStatus) => fetchRoleToggleStatus(row.id, nextStatus),
    name: row => row.name,
    onSuccess: refreshRoles,
  })

  /**
   * 编辑前重新读取详情，提交时带上最新版本号
   *
   * @param row 要编辑的角色
   */
  async function handleEdit(row: SysRoleResult) {
    await form.handleOpenEditSheetAfterFetch(
      () => fetchRoleById(row.id),
      role => form.handleOpenEditSheet(role),
    )
  }

  /**
   * 打开授权抽屉，每次都从菜单权限页签开始
   *
   * @param row 要授权的角色
   */
  function handleOpenGrantSheet(row: SysRoleResult) {
    activeAssignTab.value = 'menu'
    roleSelectList.handleOpenGrantSheet(row)
  }

  return {
    roleSelectList,
    form,
    remove,
    status,
    handleEdit,
    handleOpenGrantSheet,
    activeAssignTab,
    roleForTab,
    menuAssign,
    dataRules,
    fieldRules,
  }
}

export type UseRolePageReturn = ReturnType<typeof useRolePage>
export type RoleFormActionCtx = UseRolePageReturn['form']

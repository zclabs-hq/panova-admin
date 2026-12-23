import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { RoleSearchParams, SysRoleResult } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { fetchRoleList } from '@panova/framework/service/api'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { ref, watch } from 'vue'

interface UseRoleSelectListOptions {
  /** 角色列表的列布局身份 */
  tableKey: string
  /** 角色列表的列定义 */
  columns: MaybeRefOrGetter<DataTableColumn<SysRoleResult>[]>
}

/**
 * 角色列表：全宽分页表格，点“授权”后在抽屉里配置当前角色
 *
 * @param options 表格身份与列定义
 * @returns 角色表格、搜索词、授权抽屉开关与当前授权角色
 */
export function useRoleSelectList(options: UseRoleSelectListOptions) {
  /** 搜索框正在输入的角色名称或编码 */
  const keyword = ref('')

  /** 授权抽屉正在配置的角色，抽屉关闭后清空，下次打开重新加载 */
  const selectedRole = ref<Nullable<SysRoleResult>>(null)

  /** 授权抽屉的打开状态 */
  const { state: grantOpen, setTrue: showGrant, setFalse: hideGrant } = useBoolean()

  /** 角色列表的服务端分页表格 */
  const table = useServerDataTable<SysRoleResult, RoleSearchParams>({
    tableKey: options.tableKey,
    fetchPage: fetchRoleList,
    defaultSearchParams: () => ({}),
    columns: options.columns,
    rowId: row => row.id,
  })

  // 编辑或启停后列表刷新，抽屉标题里的角色名称和状态跟着更新
  watch(table.data, (rows) => {
    const id = selectedRole.value?.id

    if (id) {
      selectedRole.value = rows.find(row => row.id === id) ?? selectedRole.value
    }
  })

  /** 名称与编码同词模糊匹配，关键字为空时不带过滤条件 */
  async function search() {
    const trimmed = keyword.value.trim()

    await table.updateSearchParams(trimmed
      ? { name: trimmed, code: trimmed }
      : { name: undefined, code: undefined })
  }

  /**
   * 打开授权抽屉配置指定角色
   *
   * @param role 要授权的角色
   */
  function handleOpenGrantSheet(role: SysRoleResult) {
    selectedRole.value = role
    showGrant()
  }

  /** 关闭授权抽屉并清空角色，各授权页签不再保留上一次的草稿 */
  function handleCloseGrantSheet() {
    hideGrant()
    selectedRole.value = null
  }

  return {
    table,
    keyword,
    selectedRole,
    grantOpen,
    loading: table.loading,
    refresh: table.refresh,
    search,
    handleOpenGrantSheet,
    handleCloseGrantSheet,
  }
}

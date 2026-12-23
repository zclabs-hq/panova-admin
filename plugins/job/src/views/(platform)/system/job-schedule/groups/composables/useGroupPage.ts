import type { JobGroupResult, JobGroupSearchParams } from '#/service/api'
import type { JobGroupFormValues } from '../shared'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction, useFormAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { useAuthStore } from '@panova/framework/stores/auth'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_TABLE_KEY } from '#/constants/table-key'
import { JOB_DICT_TYPE } from '#/enums'
import { fetchJobGroup, fetchJobGroupCreate, fetchJobGroupDelete, fetchJobGroupPage, fetchJobGroupUpdate } from '#/service/api'
import { createGroupForm, pickGroupForm } from '../shared'
import { createGroupRowActions } from '../table/actions'
import { createGroupColumns } from '../table/columns'

/**
 * 执行器管理页：分页查询、编辑与删除
 */
export function useGroupPage() {
  const { t } = useI18n()

  /** 执行器地址类型字典 */
  const addressModeDict = useDict(JOB_DICT_TYPE.JOB_ADDRESS_MODE)

  /** 当前用户的权限状态 */
  const auth = useAuthStore()

  /** 表格列配置 */
  const columns = computed(() => createGroupColumns(t, addressModeDict))

  /** 服务端分页表格 */
  const table = useServerDataTable<JobGroupResult, JobGroupSearchParams>({
    tableKey: JOB_TABLE_KEY.PLATFORM_JOB_GROUP,
    fetchPage: fetchJobGroupPage,
    defaultSearchParams: () => ({ appname: '', name: '' }),
    columns,

    showIndex: false,
  })

  /** 按当前名称和 AppName 查询执行器 */
  async function handleSearch() {
    await table.updateSearchParams({ ...table.searchParams.value })
  }

  /** 清空执行器筛选并返回第一页 */
  async function handleReset() {
    await table.reset()
  }

  /** 新增和编辑复用通用提交流程，成功后刷新当前表格 */
  const formAction = useFormAction<JobGroupResult, JobGroupFormValues>({
    create: fetchJobGroupCreate,
    update: (row, value) => fetchJobGroupUpdate(row.id, { ...value, version: row.version }),
    onSuccess: table.refresh,
  })

  /** 保持页面对子组件提供的弹层状态 */
  const { open, handleCloseSheet, submitting: saving, row: editing } = formAction

  /** 正在编辑的表单值 */
  const form = ref<JobGroupFormValues>(createGroupForm())

  /**
   * 打开新建表单
   */
  function handleOpenCreateSheet() {
    form.value = createGroupForm()
    formAction.handleOpenCreateSheet()
  }
  /**
   * 读取最新配置后打开编辑表单
   * @param row 当前执行器
   */
  async function handleEdit(row: JobGroupResult) {
    await formAction.handleOpenEditSheetAfterFetch(
      () => fetchJobGroup(row.id),
      (detail) => {
        form.value = pickGroupForm(detail)
        formAction.handleOpenEditSheet(detail)
      },
    )
  }
  /**
   * 提交新增或编辑配置
   * @param value 待提交的表单值
   */
  async function handleSubmit(value: JobGroupFormValues) {
    if (!saving.value)
      await formAction.handleSubmit(value)
  }

  /** 删除前的确认流程 */
  const remove = useConfirmAction<JobGroupResult>({
    api: row => fetchJobGroupDelete(row.id, row.version),
    message: row => t('page.job.deleteConfirm', { name: row?.name ?? '' }),
    successMessage: () => t('common.deleteSuccess'),
    onSuccess: () => table.refresh(),
  })

  /** 按权限显示的行操作 */
  const rowActions = computed(() => createGroupRowActions(t, {
    hasPerm: permission => auth.hasPerm(permission),
    onEdit: handleEdit,
    onDelete: remove.handleOpenDialog,
  }))

  return {
    table,
    open,
    handleCloseSheet,
    saving,
    editing,
    form,
    rowActions,
    remove,
    handleOpenCreateSheet,
    handleSubmit,
    handleSearch,
    handleReset,
  }
}

export type UseGroupPageReturn = ReturnType<typeof useGroupPage>

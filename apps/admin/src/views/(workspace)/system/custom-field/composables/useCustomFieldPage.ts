import type { CustomFieldDefSearchParams, SysCustomFieldDefResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { CustomFieldFormValues } from '../shared'
import { selectionColumn } from '@panova/framework/components/data-table'
import { invalidateTableInitializations } from '@panova/framework/composables/table-filter'
import { useTablePage } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE } from '@panova/framework/enums'
import { withVersion } from '@panova/framework/lib/version'
import {
  fetchCustomFieldDefById,
  fetchCustomFieldDefCreate,
  fetchCustomFieldDefDelete,
  fetchCustomFieldDefPage,
  fetchCustomFieldDefUpdate,
  fetchCustomFieldDefUpdateStatus,
  fetchCustomFieldEntities,
} from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildCustomFieldCreateParams, buildCustomFieldUpdateParams } from '../shared'
import { createCustomFieldRowActions } from '../table/actions'
import { createCustomFieldColumns } from '../table/columns'

/**
 * 租户工作区自定义字段管理页：按业务实体筛选并维护字段定义
 *
 * @returns 表格、实体选项、字典与行操作
 */
export function useCustomFieldPage() {
  const { t } = useI18n()

  const authStore = useAuthStore()

  /**
   * 缺少角色授权权限时，禁止勾选受控字段以防批量删除触发 403
   *
   * @param row 目标自定义字段定义
   */
  const canManageControlled = (row: SysCustomFieldDefResult) =>
    !row.permissionControlled || authStore.hasPerm('sys:role:field-rule:save')

  /** 字段类型字典 */
  const fieldTypeDict = useDict(DICT_TYPE.CUSTOM_FIELD_TYPE)

  /** 启停状态字典 */
  const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

  /** 已注册支持自定义字段的业务实体列表 */
  const entitiesQuery = useQuery({
    queryKey: ['custom-field-def', 'entities'],
    queryFn: ({ signal }) => fetchCustomFieldEntities({ signal }),
  })

  /** 业务实体下拉选项 */
  const entityOptions = computed<SelectOption[]>(() =>
    (entitiesQuery.data.value ?? []).map(entity => ({
      label: entity.label,
      value: entity.entityCode,
    })),
  )

  /** 业务实体编码到展示名称的映射 */
  const entityLabelMap = computed<ReadonlyMap<string, string>>(() =>
    new Map((entitiesQuery.data.value ?? []).map(entity => [entity.entityCode, entity.label])),
  )

  /** 业务实体编码到是否支持字段权限的映射 */
  const supportsFieldPermissionMap = computed<ReadonlyMap<string, boolean>>(() =>
    new Map((entitiesQuery.data.value ?? []).map(entity => [entity.entityCode, entity.supportsFieldPermission])),
  )

  /** 选择列与自定义字段业务列 */
  const columns = computed(() => [
    selectionColumn<SysCustomFieldDefResult>({
      disabledReason: () => t('page.system.customField.permissionControlledManageNoPerm'),
    }),
    ...createCustomFieldColumns(t, {
      fieldTypeDict,
      statusDict,
      entityLabelMap: entityLabelMap.value,
    }),
  ])

  /** 自定义字段分页、新增、编辑、启停和删除流程 */
  const page = useTablePage<SysCustomFieldDefResult, CustomFieldFormValues, CustomFieldDefSearchParams>({
    table: {
      tableKey: TABLE_KEY.WORKSPACE_CUSTOM_FIELD,
      fetchPage: fetchCustomFieldDefPage,
      columns,
      enableRowSelection: row => canManageControlled(row.original),
      defaultSearchParams: () => ({
        entityCode: '',
        label: '',
        fieldType: '',
        status: '',
      }),
      tableFilter: 'custom',
    },
    form: {
      create: value => fetchCustomFieldDefCreate(buildCustomFieldCreateParams(value)),
      update: (row, value) => fetchCustomFieldDefUpdate(buildCustomFieldUpdateParams(row, value)),
      onSuccess: invalidateTableInitializations,
    },
    remove: {
      api: (_ids, rows) => fetchCustomFieldDefDelete(rows.map(withVersion)),
      message: row => t('common.deleteConfirm', {
        target: t('common.entity.customField'),
        name: row?.label ?? '',
      }),
      selectedMessage: count => t('common.batchDeleteConfirm', {
        count,
        target: t('common.entityBatch.customFields'),
      }),
      onSuccess: invalidateTableInitializations,
    },
    status: {
      api: (row, newStatus) => fetchCustomFieldDefUpdateStatus(row.id, { status: newStatus, version: row.version }),
      name: row => row.label,
      onSuccess: invalidateTableInitializations,
    },
  })

  /**
   * 编辑前重新读取详情，让提交带上最新的乐观锁版本
   *
   * @param row 目标自定义字段定义
   */
  async function handleEdit(row: SysCustomFieldDefResult) {
    await page.form.handleOpenEditSheetAfterFetch(
      () => fetchCustomFieldDefById(row.id),
      detail => page.form.handleOpenEditSheet(detail),
    )
  }

  /** 表格行操作配置，随语言切换刷新提示文案 */
  const rowActions = computed(() => createCustomFieldRowActions(t, {
    onEdit: handleEdit,
    onDelete: page.remove.handleOpenDialog,
    onStatusChange: page.status.handleOpenDialog,
  }))

  return {
    page,
    fieldTypeDict,
    statusDict,
    entityOptions,
    supportsFieldPermissionMap,
    rowActions,
  }
}

export type UseCustomFieldPageReturn = ReturnType<typeof useCustomFieldPage>

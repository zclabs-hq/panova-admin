import type { TABLE_KEY } from '@panova/framework/constants'
import type { MessageResult, MessageSearchParams } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, MESSAGE_CANCELABLE_STATUSES, WORKSPACE_TYPE } from '@panova/framework/enums'
import { fetchMessageCancel, fetchMessagePage, fetchMessageTenantOptions } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useQuery } from '@tanstack/vue-query'
import { refDebounced } from '@vueuse/core'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getMessageRecordTitle } from '../shared/record-title'
import { createMessageRecordRowActions } from '../table/actions'
import { createMessageRecordColumns } from '../table/columns'
import { useMessageDeliveries } from './useMessageDeliveries'
import { useMessageManualSend } from './useMessageManualSend'
import { useMessageReschedule } from './useMessageReschedule'

/** 页面入口配置 */
export interface UseMessageRecordPageOptions {
  /** 列布局标识 */
  tableKey: TABLE_KEY
}

/**
 * 发送记录页：分页查看消息、查看投递明细、修改或取消预约和手动发送，平台与租户工作区共用
 *
 * @param options 两端入口传入的表格标识
 * @returns 页面状态与操作
 */
export function useMessageRecordPage(options: UseMessageRecordPageOptions) {
  const { t } = useI18n()

  const auth = useAuthStore()

  const canQueryTenants = computed(() => auth.isPlatformWorkspace && auth.hasPerm('sys:message-record:tenant-query'))

  const tenantKeyword = ref('')

  const tenantSearch = refDebounced(tenantKeyword, 250)

  const tenantQuery = useQuery({
    queryKey: computed(() => ['message-tenant-options', tenantSearch.value]),
    queryFn: () => fetchMessageTenantOptions(tenantSearch.value),
    enabled: canQueryTenants,
  })

  const selectedTenant = ref<SelectOption>()

  const tenantOptions = computed<SelectOption[]>(() => {
    const tenantChoices: SelectOption[] = [
      {
        value: 'all',
        label: t('messageQuota.allWorkspaces'),
      },
      {
        value: 'platform',
        label: t('messageQuota.platform'),
      },
      ...Object.entries(tenantQuery.data.value ?? {}).map(([value, label]) => ({ value, label })),
    ]

    if (selectedTenant.value && !tenantChoices.some(option => option.value === selectedTenant.value?.value))
      tenantChoices.push(selectedTenant.value)
    return tenantChoices
  })

  /** 消息来源字典 */
  const sourceTypeDict = useDict(DICT_TYPE.MESSAGE_SOURCE_TYPE)

  /** 消息状态字典 */
  const statusDict = useDict(DICT_TYPE.MESSAGE_STATUS)

  /** 消息渠道字典 */
  const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

  /** 服务端分页查询与搜索状态 */
  const table = useServerDataTable<MessageResult, MessageSearchParams>({
    tableKey: options.tableKey,
    fetchPage: fetchMessagePage,
    defaultSearchParams: () => ({ title: '', sourceType: '', status: '' }),
    columns: computed(() => {
      const columns = createMessageRecordColumns(t, { sourceType: sourceTypeDict, channel: channelDict })

      if (auth.isPlatformWorkspace) {
        columns.unshift({
          id: 'tenantName',
          header: t('messageQuota.tenant'),
          accessorFn: row => row.tenantId
            ? row.tenantName || row.tenantId
            : t('messageQuota.platform'),
          size: 160,
        })
      }
      return columns
    }),
    showIndex: false,
  })

  const tenantSelection = computed(() => table.searchParams.value.workspace === WORKSPACE_TYPE.ALL
    ? 'all'
    : table.searchParams.value.tenantId || 'platform')

  /**
   * 查询范围由后端再次校验，租户身份不能使用跨租户参数
   * @param value 当前输入值
   */
  function selectTenant(value: unknown) {
    const selected = String(value ?? '')

    if (selected === 'all') {
      selectedTenant.value = undefined
      table.updateSearchParams({ workspace: WORKSPACE_TYPE.ALL, tenantId: undefined })
    }
    else if (selected === 'platform') {
      selectedTenant.value = undefined
      table.updateSearchParams({ workspace: WORKSPACE_TYPE.PLATFORM, tenantId: undefined })
    }
    else if (/^\d+$/.test(selected)) {
      selectedTenant.value = tenantOptions.value.find(option => option.value === selected)
      table.updateSearchParams({ workspace: WORKSPACE_TYPE.TENANT, tenantId: selected })
    }
  }

  /** 投递明细 */
  const deliveries = useMessageDeliveries(() => table.refresh())

  /** 手动发送 */
  const manual = useMessageManualSend(() => table.refresh())

  /** 修改手动预约的发送时间 */
  const reschedule = useMessageReschedule(() => table.refresh())

  /** 取消预约，只对等待发送时间或等待处理的消息有效 */
  const cancel = useConfirmAction<MessageResult>({
    api: row => fetchMessageCancel(row.id),
    message: row => t('page.system.messageRecord.cancelConfirm', {
      name: row
        ? getMessageRecordTitle(row)
        : '',
    }),
    beforeOpen: row => MESSAGE_CANCELABLE_STATUSES.includes(row.status),
    successMessage: () => t('page.system.messageRecord.cancelSuccess'),
    onSuccess: () => table.refresh(),
  })

  /** 每行的操作 */
  const rowActions = computed(() => createMessageRecordRowActions(t, {
    onDeliveries: deliveries.handleOpenSheet,
    onReschedule: reschedule.handleOpenDialog,
    onCancel: cancel.handleOpenDialog,
  }))

  return {
    table,
    canQueryTenants,
    setTenantKeyword: (value: string) => { tenantKeyword.value = value },
    tenantOptions,
    tenantSelection,
    selectTenant,
    tenantsLoading: tenantQuery.isFetching,
    sourceOptions: sourceTypeDict.options,
    statusOptions: statusDict.options,
    statusDict,
    deliveries,
    manual,
    reschedule,
    cancel,
    rowActions,
  }
}

export type UseMessageRecordPageReturn = ReturnType<typeof useMessageRecordPage>

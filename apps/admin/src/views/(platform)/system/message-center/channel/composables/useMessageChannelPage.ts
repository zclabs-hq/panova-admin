import type { MessageChannelDriverFieldResult, MessageChannelResult, MessageChannelSearchParams } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { MessageChannelFormValues } from '../shared'
import { useConfirmAction, useTablePage } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE, EXTERNAL_MESSAGE_CHANNELS } from '@panova/framework/enums'
import {
  fetchMessageChannelById,
  fetchMessageChannelCreate,
  fetchMessageChannelDelete,
  fetchMessageChannelDrivers,
  fetchMessageChannelPage,
  fetchMessageChannelSetDefault,
  fetchMessageChannelTest,
  fetchMessageChannelUpdate,
  fetchMessageChannelUpdateStatus,
} from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  buildMessageChannelCreateParams,
  buildMessageChannelTestParams,
  buildMessageChannelUpdateParams,
} from '../shared'
import { createMessageChannelRowActions } from '../table/actions'
import { createMessageChannelColumns } from '../table/columns'

/**
 * 渠道配置页：驱动、账号列表、新增编辑、启停、设为默认、删除和连接测试
 *
 * @returns 账号表格、编辑抽屉、确认流程和行操作
 */
export function useMessageChannelPage() {
  const { t, te } = useI18n()

  /** 启用状态字典选项 */
  const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

  /** 消息渠道字典 */
  const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

  /** 已安装插件提供的驱动，决定可选驱动和配置项表单 */
  const driverQuery = useQuery({
    queryKey: ['message-channel', 'drivers'],
    queryFn: ({ signal }) => fetchMessageChannelDrivers(signal),
  })

  /** 已安装的驱动，加载前为空 */
  const drivers = computed(() => driverQuery.data.value ?? [])

  /**
   * 驱动显示名称，未翻译的驱动直接显示标识
   *
   * @param provider 驱动标识
   * @returns 驱动显示名称
   */
  function providerLabel(provider: string): string {
    const key = `page.system.messageChannel.providers.${provider}`

    return te(key)
      ? t(key)
      : provider
  }

  /**
   * 配置项显示名称，未翻译的配置项直接显示配置键
   *
   * @param provider 驱动标识
   * @param field 配置项
   * @returns 配置项显示名称
   */
  function fieldLabel(provider: string, field: MessageChannelDriverFieldResult): string {
    const key = `page.system.messageChannel.fields.${provider}.${field.key}`

    return te(key)
      ? t(key)
      : field.key
  }

  /**
   * 配置项下拉选项的显示名称，未翻译时直接显示原始取值
   *
   * @param provider 驱动标识
   * @param field 配置项
   * @param option 选项值
   * @returns 选项显示名称
   */
  function fieldOptionLabel(provider: string, field: MessageChannelDriverFieldResult, option: string): string {
    const key = `page.system.messageChannel.options.${provider}.${field.key}.${option}`

    return te(key)
      ? t(key)
      : option
  }

  /**
   * 按驱动标识查找已安装的驱动定义
   *
   * @param provider 驱动标识
   * @returns 驱动定义，未安装时返回 undefined
   */
  function findDriver(provider: string) {
    return drivers.value.find(item => item.provider === provider)
  }

  /** 驱动下拉选项 */
  const providerOptions = computed<SelectOption[]>(() =>
    drivers.value.map(driver => ({
      label: providerLabel(driver.provider),
      value: driver.provider,
    })))

  /** 需要账号的渠道类型选项 */
  const channelTypeOptions = computed<SelectOption[]>(() =>
    EXTERNAL_MESSAGE_CHANNELS.map(channel => ({
      label: channelDict.label(channel),
      value: channel,
    })))

  /** 账号列 */
  const columns = computed(() => createMessageChannelColumns(t, { providerLabel, channelLabel: channelDict.label, statusDict }))

  /** 账号分页、编辑、启停和删除流程 */
  const page = useTablePage<MessageChannelResult, MessageChannelFormValues, MessageChannelSearchParams>({
    table: {
      tableKey: TABLE_KEY.PLATFORM_MESSAGE_CHANNEL,
      fetchPage: fetchMessageChannelPage,
      columns,
      defaultSearchParams: () => ({
        keyword: '',
        channelType: '',
        provider: '',
        status: '',
      }),
      tableFilter: 'custom',
    },
    form: {
      create: value => fetchMessageChannelCreate(buildMessageChannelCreateParams(value, findDriver(value.provider))),
      update: (row, value) => fetchMessageChannelUpdate(buildMessageChannelUpdateParams(row, value, findDriver(row.provider))),
    },
    status: {
      api: (row, newStatus) => fetchMessageChannelUpdateStatus(row.id, newStatus),
      name: row => row.name,
    },
    remove: {
      api: fetchMessageChannelDelete,
      message: row => t('common.deleteConfirm', {
        target: t('page.system.messageChannel.entity'),
        name: row?.name ?? '',
      }),
      selectedMessage: count => t('common.batchDeleteConfirm', {
        count,
        target: t('page.system.messageChannel.entity'),
      }),
    },
  })

  /** 设为默认账号的确认流程 */
  const setDefault = useConfirmAction<MessageChannelResult>({
    api: row => fetchMessageChannelSetDefault(row.id),
    message: row => t('page.system.messageChannel.setDefaultConfirm', {
      name: row?.name ?? '',
      channel: row
        ? channelDict.label(row.channelType)
        : '',
    }),
    successMessage: () => t('page.system.messageChannel.setDefaultSuccess'),
    onSuccess: () => page.table.refresh(),
  })

  // 连接测试期间显示加载状态并禁用测试按钮
  const { state: testing, setTrue: startTest, setFalse: stopTest } = useBoolean()

  /**
   * 用当前表单配置检查连接；编辑时未填写的密钥由后端沿用原值
   *
   * @param value 当前表单值
   */
  async function testConnection(value: MessageChannelFormValues) {
    if (testing.value) {
      return
    }
    startTest()
    try {
      await fetchMessageChannelTest(buildMessageChannelTestParams(page.form.row.value, value, findDriver(page.form.row.value?.provider ?? value.provider)))
      toast.success(t('page.system.messageChannel.testSuccess'))
    }
    finally {
      stopTest()
    }
  }

  /**
   * 编辑前重新读取账号，取得最新版本号和已保存的密钥字段名
   *
   * @param row 要编辑的账号
   */
  async function handleEdit(row: MessageChannelResult) {
    await page.form.handleOpenEditSheetAfterFetch(
      () => fetchMessageChannelById(row.id),
      detail => page.form.handleOpenEditSheet(detail),
    )
  }

  return {
    page,
    setDefault,
    statusDict,
    drivers,
    driversLoading: computed(() => driverQuery.isFetching.value),
    providerOptions,
    channelTypeOptions,
    providerLabel,
    fieldLabel,
    fieldOptionLabel,
    test: {
      loading: testing,
      run: testConnection,
    },
    rowActions: createMessageChannelRowActions(t, {
      onEdit: handleEdit,
      onSetDefault: setDefault.handleOpenDialog,
      onDelete: page.remove.handleOpenDialog,
      onStatusChange: page.status.handleOpenDialog,
    }),
  }
}

export type UseMessageChannelPageReturn = ReturnType<typeof useMessageChannelPage>

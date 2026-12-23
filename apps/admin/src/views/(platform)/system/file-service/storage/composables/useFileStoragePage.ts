import type { FileStorageConfigResult, FileStorageDriverFieldResult, FileStorageSearchParams } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { FileStorageFormValues } from '../shared'
import { useConfirmAction, useTablePage } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE } from '@panova/framework/enums'
import {
  fetchFileStorageById,
  fetchFileStorageCreate,
  fetchFileStorageDelete,
  fetchFileStorageDrivers,
  fetchFileStoragePage,
  fetchFileStorageSetDefault,
  fetchFileStorageTest,
  fetchFileStorageUpdate,
  fetchFileStorageUpdateStatus,
} from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  buildFileStorageCreateParams,
  buildFileStorageTestParams,
  buildFileStorageUpdateParams,
} from '../shared'
import { createFileStorageRowActions } from '../table/actions'
import { createFileStorageColumns } from '../table/columns'

/**
 * 存储配置页：驱动、列表、新增编辑、启停、设为默认、删除和连接测试
 *
 * @returns 存储配置表格、编辑抽屉、确认流程和行操作
 */
export function useFileStoragePage() {
  const { t, te } = useI18n()

  /** 启用状态字典选项 */
  const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

  /** 已启用插件提供的驱动，决定可选驱动和配置项表单 */
  const driverQuery = useQuery({
    queryKey: computed(() => ['file-storage', 'drivers']),
    queryFn: ({ signal }) => fetchFileStorageDrivers(signal),
  })

  /** 已启用的驱动，加载前为空 */
  const drivers = computed(() => driverQuery.data.value ?? [])

  /**
   * 驱动显示名称，未翻译的驱动直接显示标识
   *
   * @param provider 驱动标识
   * @returns 驱动显示名称
   */
  function providerLabel(provider: string): string {
    const key = `fileStorage.providers.${provider}`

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
  function fieldLabel(provider: string, field: FileStorageDriverFieldResult): string {
    const key = `fileStorage.fields.${provider}.${field.key}`

    return te(key)
      ? t(key)
      : field.key
  }

  /** 驱动下拉选项 */
  const providerOptions = computed<SelectOption[]>(() =>
    drivers.value.map(driver => ({
      label: providerLabel(driver.provider),
      value: driver.provider,
    })))

  /** 存储配置列 */
  const columns = computed(() => createFileStorageColumns(t, { providerLabel, statusDict }))

  /** 存储配置分页、编辑、启停和删除流程 */
  const page = useTablePage<FileStorageConfigResult, FileStorageFormValues, FileStorageSearchParams>({
    table: {
      tableKey: TABLE_KEY.PLATFORM_FILE_STORAGE,
      fetchPage: fetchFileStoragePage,
      columns,
      defaultSearchParams: () => ({ keyword: '', provider: '', status: '' }),
      tableFilter: 'custom',
    },
    form: {
      create: value => fetchFileStorageCreate(buildFileStorageCreateParams(value)),
      update: (row, value) => fetchFileStorageUpdate(buildFileStorageUpdateParams(row, value)),
    },
    status: {
      api: (row, newStatus) => fetchFileStorageUpdateStatus(row.id, newStatus),
      name: row => row.name,
    },
    remove: {
      api: fetchFileStorageDelete,
      message: row => t('common.deleteConfirm', {
        target: t('fileStorage.entity'),
        name: row?.name ?? '',
      }),
      selectedMessage: count => t('common.batchDeleteConfirm', {
        count,
        target: t('fileStorage.entity'),
      }),
    },
  })

  /** 设为默认存储的确认流程 */
  const setDefault = useConfirmAction<FileStorageConfigResult>({
    api: row => fetchFileStorageSetDefault(row.id),
    message: row => t('fileStorage.setDefaultConfirm', { name: row?.name ?? '' }),
    successMessage: () => t('fileStorage.setDefaultSuccess'),
    onSuccess: () => page.table.refresh(),
  })

  // 连接测试期间显示加载状态并禁用测试按钮
  const { state: testing, setTrue: startTest, setFalse: stopTest } = useBoolean()

  /**
   * 用当前表单配置测试连接；编辑时未填写的密钥由后端沿用原值
   *
   * @param value 当前表单值
   */
  async function testConnection(value: FileStorageFormValues) {
    startTest()
    try {
      await fetchFileStorageTest(buildFileStorageTestParams(page.form.row.value, value))
      toast.success(t('fileStorage.testSuccess'))
    }
    finally {
      stopTest()
    }
  }

  /**
   * 编辑前重新读取配置，取得最新版本号和已保存的密钥字段名
   *
   * @param row 要编辑的存储配置
   */
  async function handleEdit(row: FileStorageConfigResult) {
    await page.form.handleOpenEditSheetAfterFetch(
      () => fetchFileStorageById(row.id),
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
    providerLabel,
    fieldLabel,
    test: {
      loading: testing,
      run: testConnection,
    },
    rowActions: createFileStorageRowActions(t, {
      onEdit: handleEdit,
      onSetDefault: setDefault.handleOpenDialog,
      onDelete: page.remove.handleOpenDialog,
      onStatusChange: page.status.handleOpenDialog,
    }),
  }
}

export type UseFileStoragePageReturn = ReturnType<typeof useFileStoragePage>

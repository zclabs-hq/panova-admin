import type { SystemTaskResult, TaskCategory } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { MyTaskSearchFields } from '../shared'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE } from '@panova/framework/enums'
import { createRecentLocalDateRange } from '@panova/framework/lib/dayjs'
import { fetchTaskMine } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useBackgroundTaskStore } from '@panova/framework/stores/background-task'
import { useSystemSettingStore } from '@panova/framework/stores/system-setting'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { TASK_CATEGORY_VALUES, toTaskMineParams } from '../shared'
import { createMyTaskRowActions } from '../table/actions'
import { createMyTaskColumns } from '../table/columns'

/** 未配置任务面板显示天数时，列表默认查询最近 30 天的任务 */
const DEFAULT_RECENT_DAYS = 30

/**
 * 分页查询当前工作区内本人发起的任务，并管理筛选条件和详情抽屉
 *
 * @returns 表格实例、筛选选项、行操作与详情抽屉控制
 */
export function useMyTaskPage() {
  const { t } = useI18n()

  /** 用于区分平台和租户工作区的登录信息 */
  const authStore = useAuthStore()

  /** 全局任务操作（取消、重试、下载） */
  const taskStore = useBackgroundTaskStore()

  /** 任务面板的展示天数，用于设置列表初始日期范围 */
  const systemSetting = useSystemSettingStore()

  /** 任务状态字典 */
  const statusDict = useDict(DICT_TYPE.TASK_STATUS)

  /** 业务来源字典 */
  const businessDict = useDict(DICT_TYPE.FILE_BUSINESS_SOURCE)

  /** 平台和租户分别保存任务表格布局 */
  const tableKey = authStore.isPlatformWorkspace
    ? TABLE_KEY.PLATFORM_MY_TASK
    : TABLE_KEY.WORKSPACE_MY_TASK

  /** 任务分类页签选项 */
  const categoryOptions = computed<SelectOption<TaskCategory>[]>(() =>
    TASK_CATEGORY_VALUES.map(value => ({
      value,
      label: t(`task.list.categories.${value}`),
    })),
  )

  /** 任务状态筛选选项 */
  const statusOptions = statusDict.options

  /**
   * 列表初始日期范围沿用任务面板的展示天数，未配置时取最近 30 天
   *
   * @returns 本地日期区间
   */
  function createDefaultDateRange() {
    const days = systemSetting.taskListDays > 0
      ? systemSetting.taskListDays
      : DEFAULT_RECENT_DAYS

    return createRecentLocalDateRange('DATE', days) ?? null
  }

  /** 我的任务列表列定义 */
  const columns = computed(() => createMyTaskColumns(t, { status: statusDict, business: businessDict }))

  /** 服务端分页表格与筛选条件 */
  const table = useServerDataTable<SystemTaskResult, MyTaskSearchFields>({
    tableKey,
    sortingMode: 'off',
    filteringMode: 'off',
    fetchPage: (params, context) => fetchTaskMine(toTaskMineParams(params), context),
    defaultSearchParams: () => ({
      category: 'ALL',
      status: '',
      keyword: '',
      dateRange: createDefaultDateRange(),
    }),
    columns,
    showIndex: false,
  })

  /** 任务详情抽屉开关 */
  const { state: sheetOpen, setTrue: showSheet, setValue: setSheetState } = useBoolean()

  /** 当前在详情抽屉查看的任务 ID */
  const selectedTaskId = shallowRef<Nullable<string>>(null)

  /**
   * 打开指定任务的详情抽屉
   *
   * @param row 目标任务记录
   */
  function openTaskSheet(row: SystemTaskResult) {
    selectedTaskId.value = row.id
    showSheet()
  }

  /**
   * 同步抽屉开关，关闭时清空当前任务 ID
   *
   * @param value 目标开关状态
   */
  function setTaskSheetOpen(value: boolean) {
    setSheetState(value)
    if (!value) {
      selectedTaskId.value = null
    }
  }

  /** 表格行与右键菜单操作 */
  const rowActions = computed(() => createMyTaskRowActions(t, {
    onInspect: openTaskSheet,
    onDownload: row => taskStore.downloadResult(row),
    onCancel: async (row) => {
      await taskStore.cancelTask(row)
      await table.refresh()
    },
    canRetry: row => taskStore.canRetryTask(row),
    onRetry: async (row) => {
      await taskStore.retryTask(row)
      await table.refresh()
    },
  }))

  return {
    table,
    statusDict,
    categoryOptions,
    statusOptions,
    rowActions,
    sheetOpen,
    selectedTaskId,
    openTaskSheet,
    setTaskSheetOpen,
  }
}

/** 我的任务页上下文类型 */
export type UseMyTaskPageReturn = ReturnType<typeof useMyTaskPage>

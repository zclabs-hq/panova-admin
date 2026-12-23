import type { JobGroupResult, JobTaskResult, JobTaskSearchParams } from '#/service/api'
import type { JobColumnDicts } from '../table/columns'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { getNamespace } from '@panova/framework/router/namespaces'
import { buildNamespacePath } from '@panova/framework/router/transform'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useViewport } from '@panova/utils/composables/useViewport'
import { computed, onMounted, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_TABLE_KEY } from '#/constants/table-key'
import { JOB_DICT_TYPE, JOB_TRIGGER_STATUS } from '#/enums'
import { fetchJobGroups, fetchJobTaskDelete, fetchJobTaskPage, fetchJobTaskStart, fetchJobTaskStop } from '#/service/api'
import { createJobRowActions } from '../table/actions'
import { createJobColumns } from '../table/columns'
import { useJobEditor } from './useJobEditor'
import { useJobTrigger } from './useJobTrigger'

/** 任务列表组合查询、编辑、执行与确认流程 */
export function useJobPage() {
  const { t } = useI18n()

  /** 调度状态字典 */
  const triggerStatusDict = useDict(JOB_DICT_TYPE.JOB_TRIGGER_STATUS)

  /** 任务列表用到的字典 */
  const columnDicts: JobColumnDicts = {
    scheduleType: useDict(JOB_DICT_TYPE.JOB_SCHEDULE_TYPE),
    glueType: useDict(JOB_DICT_TYPE.JOB_GLUE_TYPE),
    triggerStatus: triggerStatusDict,
  }

  /** 当前平台操作权限 */
  const auth = useAuthStore()

  const { navigateTo } = useNavigation()

  /** 小屏动作折叠后使用紧凑列宽 */
  const { isMobile } = useViewport()

  /** 当前账号可访问的执行器 */
  const groups = shallowRef<JobGroupResult[]>([])

  /** 分组未加载前不发无范围任务查询 */
  const { state: groupLoading, setTrue: startGroupLoad, setFalse: stopGroupLoad } = useBoolean(true)

  /** 区分没有可访问分组与加载失败 */
  const { state: groupFailed, setTrue: markGroupFailed, setFalse: clearGroupFailed } = useBoolean()

  /** 分组筛选选项与任务表共享同一批授权数据 */
  const groupOptions = computed(() => groups.value.map(group => ({ value: group.id, label: group.name })))

  /** 只用明确的启停状态筛选，不混淆任务正在执行与调度已启用 */
  const statusOptions = computed(() => triggerStatusDict.options.value.filter(option => option.value !== String(JOB_TRIGGER_STATUS.UNSPECIFIED)))

  /** 展示列与操作列随语言、分组和视口更新 */
  const columns = computed(() => createJobColumns(t, groups.value, isMobile.value, columnDicts, auth.hasPerm('job:log:page')
    ? handleRecords
    : undefined))

  /** 独立分页与草稿筛选，取得分组后才首次查询 */
  const table = useServerDataTable<JobTaskResult, JobTaskSearchParams>({
    tableKey: JOB_TABLE_KEY.PLATFORM_JOB,
    fetchPage: fetchJobTaskPage,
    defaultSearchParams: () => ({
      jobGroup: groups.value[0]?.id,
      name: '',
      executorHandler: '',
      author: '',
    }),
    enabled: computed(() => groups.value.length > 0),
    immediate: false,
    columns,

    showIndex: false,
  })

  /** 新建编辑复用项目抽屉提交流程 */
  const editor = useJobEditor(groups, () => table.searchParams.value.jobGroup, table.refresh)

  /** 手动执行的目标和提交状态独立于编辑 */
  const trigger = useJobTrigger()

  /** GLUE 只保留入口选中的任务，源码由专用权限接口读取 */
  const selected = shallowRef<JobTaskResult | null>(null)

  /** 源码抽屉开关 */
  const { state: glueOpen, setTrue: showGlueSheet, setFalse: hideGlueSheet } = useBoolean()

  /** 删除任务使用统一确认流程 */
  const remove = useConfirmAction<JobTaskResult>({
    api: row => fetchJobTaskDelete(row.id, row.version),
    message: row => t('page.job.deleteConfirm', { name: row?.name ?? '' }),
    successMessage: () => t('common.deleteSuccess'),
    onSuccess: table.refresh,
  })

  /** 启停是调度状态操作，确认后才调用对应接口 */
  const status = useConfirmAction<JobTaskResult>({
    api: row => row.triggerStatus === JOB_TRIGGER_STATUS.RUNNING
      ? fetchJobTaskStop(row.id)
      : fetchJobTaskStart(row.id),
    message: row => t(row?.triggerStatus === JOB_TRIGGER_STATUS.RUNNING
      ? 'page.job.stopConfirm'
      : 'page.job.startConfirm', { name: row?.name ?? '' }),
    onSuccess: table.refresh,
  })

  /** 写操作和详情加载中禁止重复发起另一行操作 */
  const busy = computed(() => editor.detailLoading.value || editor.form.submitting.value
    || trigger.saving.value || status.dialog.submitting?.value === true || remove.dialog.submitting?.value === true)

  /**
   * 选择非 BEAN 任务后打开源码工作区
   * @param row 当前任务
   */
  function handleOpenGlueSheet(row: JobTaskResult) {
    selected.value = row
    showGlueSheet()
  }

  /**
   * 携带任务及执行器筛选打开执行记录，接收页应用后会清除路由参数
   * @param row 要查看执行记录的任务
   */
  function handleRecords(row: JobTaskResult) {
    void navigateTo({
      path: buildNamespacePath('/system/job-schedule/records', getNamespace('platform')),
      query: { jobGroup: row.jobGroup, jobId: row.id },
    })
  }

  /** 行内图标操作与权限判断共用一份配置 */
  const rowActions = computed(() => createJobRowActions(t, {
    hasPerm: permission => auth.hasPerm(permission),
    busy: () => busy.value,
    onEdit: editor.handleEdit,
    onStatusChange: status.handleOpenDialog,
    onTrigger: trigger.handleOpenSheet,
    onGlue: handleOpenGlueSheet,
    onDelete: remove.handleOpenDialog,
  }))

  /** 读取分组后应用首个可访问范围，失败保留重试入口 */
  async function loadGroups() {
    startGroupLoad()
    clearGroupFailed()
    try {
      groups.value = await fetchJobGroups()
      if (groups.value.length)
        await table.updateSearchParams({ jobGroup: groups.value[0]!.id })
    }
    catch (error) {
      markGroupFailed()
      toastRequestError(error)
    }
    finally {
      stopGroupLoad()
    }
  }

  /** 将筛选草稿应用到服务端分页 */
  async function handleSearch() {
    await table.updateSearchParams({ ...table.searchParams.value })
  }

  /** 恢复初始执行器范围与查询条件 */
  async function handleReset() {
    await table.reset()
  }

  onMounted(() => {
    void loadGroups()
  })

  return {
    table,
    groups,
    groupOptions,
    statusOptions,
    groupLoading,
    groupFailed,
    editor,
    trigger,
    selected,
    glueOpen,
    handleCloseGlueSheet: hideGlueSheet,
    rowActions,
    remove,
    status,
    busy,
    loadGroups,
    handleSearch,
    handleReset,
  }
}

/** 任务展示组件使用的页面状态和操作 */
export type UseJobPageReturn = ReturnType<typeof useJobPage>

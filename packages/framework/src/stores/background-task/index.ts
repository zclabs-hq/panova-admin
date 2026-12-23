import type { BusinessFileOwnerParams, SystemTaskResult } from '@panova/framework/service/api'
import { MY_MESSAGE_PERMISSION, TABLE_KEY } from '@panova/framework/constants'
import { TASK_STATUS } from '@panova/framework/enums'
import { fetchTaskExportRetry, fetchTaskFileZip } from '@panova/framework/service/api'
import { queryClient } from '@panova/framework/service/query-client'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useMessageInboxStore } from '@panova/framework/stores/message-inbox'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useStreamFallback } from '@panova/utils/composables/useStreamFallback'
import { useEventListener } from '@vueuse/core'
import { defineStore } from 'pinia'
import { computed, shallowRef, watch } from 'vue'
import { isExportTask } from './task-display'
import { downloadSource } from './task-notice'
import { useTaskList } from './useTaskList'
import { useUploadQueue } from './useUploadQueue'

export {
  canDownloadTaskResult,
  canDownloadTaskSource,
  formatTaskDuration,
  formatTaskFormats,
  formatTaskLocale,
  isExportTask,
  isImportTask,
  taskCategoryIcon,
  taskErrorsOf,
  taskResultFilesOf,
  taskSourceFilesOf,
  taskSubtitleOf,
  taskTitleOf,
} from './task-display'
export { downloadSource, resultFileName } from './task-notice'
export type { AttachmentUploadEntry, AttachmentUploadOwner, AttachmentUploadProgress, AttachmentUploadStatus } from './upload-entry'
export { attachmentListKey, attachmentOwnerKey, isUploadFailed } from './upload-entry'

/** 站内提醒连接不可用、又有进行中的任务时，刷新任务列表的间隔；连接正常时状态和进度由服务端推送 */
const POLL_MS = 3_000

/**
 * 全局后台任务与上传队列，推送更新任务，断线时定时补查
 * 身份切换时取消上传并丢弃后续结果，队列及字节进度仅保存在内存
 */
export const useBackgroundTaskStore = defineStore('background-task', () => {
  /** 登录身份，用于识别身份切换 */
  const auth = useAuthStore()

  /** 站内提醒连接，推送任务的状态和计数 */
  const inbox = useMessageInboxStore()

  /** 当前登录身份的键；未登录或正在切换身份时为空 */
  const identity = computed(() => {
    if (!auth.isLoggedIn || !auth.userProfile || auth.isSwitchingIdentity || auth.isSwitchingTenant) {
      return ''
    }
    return [
      auth.userProfile.id,
      auth.contextType,
      auth.workspace?.tenant?.id ?? '',
      auth.isImpersonating,
    ].join(':')
  })

  /** 任务列表，使用推送更新进度，负责结束提示和结果下载 */
  const taskList = useTaskList({ identity })

  /** 上传队列：批次拆分、直传与后端接收、心跳和重试 */
  const uploadQueue = useUploadQueue({
    identity,
    markTaskStarted: taskList.markTaskStarted,
    trackTask: taskList.trackTask,
    applyTask: taskList.applyTask,
    cancelTask: taskList.cancelTask,
    refresh: taskList.refresh,
  })

  /** 任务入口已就绪，可以按需读取列表 */
  const { state: started, setTrue: markStarted, setFalse: markStopped } = useBoolean()

  /** 消息概况显示有进行中的任务时读取列表，没有权限查看概况时也读取一次 */
  const listRequired = computed(() => started.value && (inbox.activeTaskCount > 0 || !auth.hasPerm(MY_MESSAGE_PERMISSION)))

  /** 任务面板的开关 */
  const { state: panelOpen, setValue: setPanelState } = useBoolean()

  /** 任务面板和导入弹框共用的详情抽屉开关 */
  const { state: sheetOpen, setValue: setSheetState } = useBoolean()

  /** 当前在全局任务详情抽屉中查看的任务 ID */
  const sheetTaskId = shallowRef<Nullable<string>>(null)

  /** 进行中的任务数；本页还在上传、任务列表里还没有记录的批次也计入，避免两次读取之间误判为全部结束 */
  const activeCount = computed(() => {
    const listed = new Set(taskList.tasks.value.map(task => task.id))

    return taskList.activeTasks.value.length + uploadQueue.countUnlistedBatches(listed)
  })

  /**
   * 取消进行中的任务；本页发起的上传同时停止
   *
   * @param task 进行中的任务
   */
  async function cancelTask(task: SystemTaskResult) {
    uploadQueue.abortTaskUploads(task.id)
    await taskList.cancelTask(task.id)
  }

  /**
   * 上传任务可重传失败的文件，单据导出和数据导出在失败或取消后可以重试
   *
   * @param task 已结束的任务
   */
  function canRetryTask(task: SystemTaskResult) {
    return uploadQueue.getRetryableUploads(task).length > 0
      || (isExportTask(task)
        && (task.status === TASK_STATUS.FAILED || task.status === TASK_STATUS.CANCELLED))
  }

  /**
   * 重新生成导出文件，或重新上传任务中失败的文件
   *
   * @param task 需要重试的任务
   * @returns 提交导出重试时返回新任务 ID，否则为空
   */
  async function retryTask(task: SystemTaskResult): Promise<Nullable<string>> {
    if (isExportTask(task)) {
      try {
        const nextTaskId = await fetchTaskExportRetry(task.id)

        taskList.trackTask(nextTaskId)
        return nextTaskId
      }
      catch (error) {
        toastRequestError(error)
        return null
      }
    }
    uploadQueue.retryUploads(uploadQueue.getRetryableUploads(task))
    return null
  }

  /**
   * 提交打包下载任务，生成完成后在任务入口下载
   *
   * @param owner 附件所属单据
   * @param ids 待打包的文件 ID
   * @returns 提交成功时为 true
   */
  async function submitZipTask(owner: BusinessFileOwnerParams, ids: string[]): Promise<boolean> {
    try {
      taskList.trackTask(await fetchTaskFileZip({ ...owner, ids }))
      return true
    }
    catch (error) {
      toastRequestError(error)
      return false
    }
  }

  /**
   * 在全局任务详情抽屉中打开指定任务
   *
   * @param id 任务 ID
   */
  function openTask(id: string) {
    sheetTaskId.value = id
    setPanelState(false)
    setSheetState(true)
  }

  /**
   * 同步全局任务详情抽屉开关，关闭时清空当前任务 ID
   *
   * @param value 目标打开状态
   */
  function setTaskSheetOpen(value: boolean) {
    setSheetState(value)
    if (!value) {
      sheetTaskId.value = null
    }
  }

  /**
   * 打开任务面板时，若尚未加载列表则发起查询
   *
   * @param value 面板的目标状态
   */
  function setPanelOpen(value: boolean) {
    setPanelState(value)
    if (value) {
      taskList.ensureTasksLoaded()
    }
  }

  /** 任务入口挂载时开始工作，是否立即读取任务列表由概况决定 */
  function start() {
    markStarted()
  }

  /** 任务入口卸载时停止轮询，进行中的上传不受影响 */
  function stop() {
    markStopped()
  }

  inbox.onTaskChanged(taskList.handleTaskSignal)

  // 任务增减或状态变化时刷新「我的任务」，仅更新进度时不重新查询
  watch(() => taskList.tasks.value.map(task => `${task.id}:${task.status}`).join(','), () => {
    if (!identity.value)
      return

    const tableKey = auth.isPlatformWorkspace
      ? TABLE_KEY.PLATFORM_MY_TASK
      : TABLE_KEY.WORKSPACE_MY_TASK

    void queryClient.invalidateQueries({
      queryKey: [tableKey],
    })
  })

  /**
   * 断线轮询和重连后的补查；没读过列表、也没有跟踪中的任务时没有要补的，由概况决定何时读取
   * 进行中的读取可能早于断线期间的变化，补查不沿用它
   */
  function refreshFallback() {
    // 断线轮询等待上一次读取完成，恢复连接后仍补查
    if (!inbox.connected && taskList.loading.value)
      return
    if (listRequired.value || taskList.hasTaskState()) {
      void taskList.refresh()
    }
  }

  // 连接正常时由推送更新任务，断开期间只在有进行中任务时轮询，重连后刷新一次
  useStreamFallback({
    connected: () => inbox.connected,
    onReconnected: inbox.onReconnected,
    interval: POLL_MS,
    active: () => started.value && activeCount.value > 0,
    refresh: refreshFallback,
  })

  // 文件由当前页面发送，刷新或关闭页面会中断上传，还有没传完的文件时先让浏览器确认
  useEventListener(window, 'beforeunload', (event: BeforeUnloadEvent) => {
    if (!uploadQueue.hasPendingUploads.value) {
      return
    }
    event.preventDefault()
    event.returnValue = ''
  })

  // 切换租户、代入或退出登录时取消进行中的上传，新身份就绪且需要时重新读取任务
  watch([identity, listRequired], ([next, required], [previous]) => {
    if (next !== previous) {
      uploadQueue.reset()
      taskList.reset()
      setTaskSheetOpen(false)
    }
    // 连接正常时沿用进行中的读取，之后发生的变化会经推送补查；身份变化时 reset 已作废旧读取
    if (next && required && !(inbox.connected && taskList.loading.value)) {
      void taskList.refresh()
    }
  })

  return {
    tasks: taskList.tasks,
    panelOpen,
    sheetOpen,
    sheetTaskId,
    loading: taskList.loading,
    uploadEntries: uploadQueue.uploadEntries,
    lastStartedAt: taskList.lastStartedAt,
    activeTasks: taskList.activeTasks,
    finishedTasks: taskList.finishedTasks,
    activeCount,
    upload: uploadQueue.upload,
    retryUpload: uploadQueue.retryUpload,
    removeUpload: uploadQueue.removeUpload,
    cancelOwnerUploads: uploadQueue.cancelOwnerUploads,
    clearDoneUploads: uploadQueue.clearDoneUploads,
    getUploadProgress: uploadQueue.getUploadProgress,
    cancelTask,
    canRetryTask,
    retryTask,
    clearTasks: taskList.clearTasks,
    downloadResult: taskList.downloadResult,
    downloadResultFile: taskList.downloadResultFile,
    downloadSource,
    trackTask: taskList.trackTask,
    submitZipTask,
    openTask,
    setTaskSheetOpen,
    setPanelOpen,
    start,
    stop,
  }
})

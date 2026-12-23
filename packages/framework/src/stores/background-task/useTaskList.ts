import type { SystemTaskResult, SystemTaskSignalResult } from '@panova/framework/service/api'
import type { ComputedRef, Ref } from 'vue'
import { isTaskActive, TASK_STATUS, TASK_TYPE_SOURCE } from '@panova/framework/enums'
import { fetchTaskCancel, fetchTaskClear, fetchTaskMine, fetchTaskResult, fetchTaskResultFile } from '@panova/framework/service/api'
import { queryClient } from '@panova/framework/service/query-client'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { saveFileBlob } from '@panova/utils/file'
import { computed, shallowRef } from 'vue'
import { canDownloadTaskResult, taskResultFilesOf } from './task-display'
import { parseTaskSignal, resultFileName, showTaskNotice } from './task-notice'
import { attachmentListKey, attachmentOwnerKey } from './upload-entry'

/** 任务列表一次读取的条数，入口只展示最近的任务 */
const TASK_PAGE_SIZE = 50

/**
 * 上传结束后只刷新本单据的附件，关闭弹窗后仍能更新表单中的文件名
 *
 * @param task 已结束的上传任务
 * @param refreshed 本次已刷新的单据
 */
async function markOwnerChanged(task: SystemTaskResult, refreshed: Set<string>) {
  const { businessModule, businessType, businessId } = task

  if (!businessModule || !businessType || !businessId) {
    return
  }

  const owner = { businessModule, businessType, businessId }

  const key = attachmentOwnerKey(owner)

  if (refreshed.has(key))
    return

  refreshed.add(key)

  const filters = {
    queryKey: attachmentListKey(owner),
    exact: true,
  }

  // 首次查询可能只读到上传前的列表，失效前先取消，避免复用旧请求
  await queryClient.cancelQueries(filters)
  await queryClient.invalidateQueries(filters)
}

/** 任务列表依赖的登录身份 */
interface UseTaskListOptions {
  /** 当前登录身份的键，身份变化后丢弃迟到的读取和推送结果 */
  identity: Ref<string> | ComputedRef<string>
}

/**
 * 后台任务列表：读取、推送合并、结束提示与结果下载
 *
 * @param options 登录身份
 */
export function useTaskList(options: UseTaskListOptions) {
  const { identity } = options

  /** 当前用户未清除的任务，进行中的在前 */
  const tasks = shallowRef<SystemTaskResult[]>([])

  /** 最近一次发起任务的时间，任务入口据此滑出 */
  const lastStartedAt = shallowRef(0)

  /** 任务列表的读取，只采用最后一次发出的结果 */
  const refreshGuard = useRaceGuard()

  /** 跟踪到结束的任务：本页发起的、本页读到过进行中的，以及服务端推送过、本页还没见到结束的 */
  const trackedIds = new Set<string>()

  /** 仅在发起列表导出的页签自动下载成品 */
  const autoDownloadIds = new Set<string>()

  /** 当前身份已读取过任务列表 */
  let loaded = false

  /** 读取期间等待列表反映的任务变化：键为任务 ID，值为推送的状态，为空时只要求任务出现在列表中 */
  const pendingChanges = new Map<string, Nullable<TASK_STATUS>>()

  /** 后端进行中的任务 */
  const activeTasks = computed(() => tasks.value.filter(task => isTaskActive(task.status)))

  /** 已结束的任务 */
  const finishedTasks = computed(() => tasks.value.filter(task => !isTaskActive(task.status)))

  /**
   * 读取最新的任务列表；身份已变化或之后又发起了读取时丢弃结果
   */
  async function refresh() {
    // 1. 记下发起请求时的身份，响应返回后只更新同一身份的任务
    const current = identity.value

    if (!current) {
      return
    }

    // 2. 并发读取时只采用最后发出的一次，先发出的响应晚到时不再覆盖较新的状态，也不重复提示
    await refreshGuard.run(async (isStale) => {
      try {
        // 列表中的已结束任务受面板天数限制，更早的任务可在「我的任务」页或操作日志查看
        const page = await fetchTaskMine({ pageNo: 1, pageSize: TASK_PAGE_SIZE, includeHistory: false })

        if (!isStale() && current === identity.value) {
          const merged = keepNewerState(page.data)

          // 先处理刚结束的任务，再替换列表
          handleFinishedTasks(merged)
          tasks.value = merged
          loaded = true
        }
      }
      catch {
        // 读取失败时保留现有列表，等待后续推送、重连或轮询重新读取
      }
    })

    // 3. 最后一次读取结束后，列表仍未反映读取期间登记的变化时再读一次
    if (!refreshGuard.loading.value && current === identity.value && hasUnreflectedChanges()) {
      void refresh()
    }
  }

  /**
   * 检查读取期间登记的变化是否都已出现在列表中，检查后清空登记
   * 读取可能早于变化发出，这时列表还是旧状态，需要补读
   *
   * @returns 还有变化没有反映到列表时为 true
   */
  function hasUnreflectedChanges(): boolean {
    const shown = new Map(tasks.value.map(task => [task.id, task]))

    const unreflected = [...pendingChanges].some(([id, status]) => {
      const task = shown.get(id)

      // 进行中的推送只要求任务出现，计数由后续推送更新；结束的推送要求列表中的任务也已结束
      return !task || (status != null && !isTaskActive(status) && isTaskActive(task.status))
    })

    pendingChanges.clear()
    return unreflected
  }

  /**
   * 合并列表快照和本地状态：快照可能早于推送或接口返回的结果，任务结束后不会回到进行中，两边都在进行时保留较新的状态和计数
   *
   * @param latest 读取到的任务列表
   * @returns 合并后的任务列表
   */
  function keepNewerState(latest: SystemTaskResult[]): SystemTaskResult[] {
    const shown = new Map(tasks.value.map(task => [task.id, task]))

    return latest.map((task) => {
      const known = shown.get(task.id)

      if (!known || !isTaskActive(task.status)) {
        return task
      }
      if (!isTaskActive(known.status)) {
        return known
      }
      // 进行中的任务只会从排队转为执行，计数只增不减
      return {
        ...task,
        status: known.status === TASK_STATUS.RUNNING
          ? known.status
          : task.status,
        succeeded: Math.max(task.succeeded, known.succeeded),
        failed: Math.max(task.failed, known.failed),
      }
    })
  }

  /**
   * 处理刚结束的任务：上传任务刷新附件列表，成功或失败时提示结果，处理过的不再跟踪
   * 取消和过期是用户操作或到期清理，不提示
   *
   * @param latest 最新的任务列表
   */
  function handleFinishedTasks(latest: SystemTaskResult[]) {
    const refreshed = new Set<string>()

    latest.forEach((task) => {
      // 1. 记录进行中的任务，只处理跟踪过且刚结束的任务
      if (isTaskActive(task.status)) {
        trackedIds.add(task.id)
        return
      }
      if (!trackedIds.delete(task.id)) {
        return
      }

      // 2. 本页发起的导出成功后按需下载结果
      if (autoDownloadIds.delete(task.id) && task.status === TASK_STATUS.SUCCEEDED && canDownloadTaskResult(task)) {
        void downloadResult(task)
      }

      // 3. 刷新单据附件并提示结果，取消或中断前已收到的文件仍会保留
      if (task.type === TASK_TYPE_SOURCE.SYSTEM_FILE_UPLOAD) {
        void markOwnerChanged(task, refreshed)
      }
      if (task.status === TASK_STATUS.SUCCEEDED || task.status === TASK_STATUS.FAILED) {
        showTaskNotice(task, downloadResult)
      }
    })
  }

  /**
   * 收到服务端推送的任务状态和计数
   *
   * @param data 事件数据
   */
  function handleTaskSignal(data: string) {
    const signal = parseTaskSignal(data)

    if (signal) {
      applyTaskSignal(signal)
    }
  }

  /**
   * 按推送更新任务列表
   * 进行中的任务直接更新计数，不发请求；新任务和结束的任务缺少类型名称、结果文件和失败原因，重新读取一次，正在读取时记为待重读
   *
   * @param signal 推送的状态和计数
   */
  function applyTaskSignal(signal: SystemTaskSignalResult) {
    if (!identity.value) {
      return
    }

    // 1. 已知且进行中的任务直接更新计数，忽略已结束任务的迟到进度
    const known = tasks.value.find(task => task.id === signal.id)

    if (known && isTaskActive(signal.status)) {
      // 已结束的任务不会回到进行中，迟到的进度直接丢弃
      if (isTaskActive(known.status)) {
        tasks.value = tasks.value.map(task => task.id === signal.id
          ? {
              ...task,
              ...signal,
            }
          : task)
      }
      return
    }

    // 2. 相同的结束状态不再处理，新任务或新结束状态需要读取详情
    if (known?.status === signal.status) {
      return
    }

    // 任务可能在列表首次读到前就结束，先登记新任务，补查详情后才能提示结果
    if (!known || isTaskActive(known.status)) {
      trackedIds.add(signal.id)
    }

    // 3. 读取列表补齐详情
    refreshFor(signal.id, signal.status)
  }

  /**
   * 读取列表以反映一个任务的变化；已有读取在进行时只登记，等它返回后列表仍缺这项变化才补读
   *
   * @param id 任务 ID
   * @param status 推送的状态；为空时只要求任务出现在列表中
   */
  function refreshFor(id: string, status: Nullable<TASK_STATUS> = null) {
    if (!refreshGuard.loading.value) {
      void refresh()
      return
    }
    // 同一任务先后登记时保留状态要求，只要求出现的登记不覆盖已记下的结束状态
    pendingChanges.set(id, status ?? pendingChanges.get(id) ?? null)
  }

  /**
   * 跟踪本页发起的任务：记录发起时间并读取列表
   *
   * @param id 新任务 ID
   * @param trackOptions 跟踪选项
   * @param trackOptions.autoDownload 是否在本页自动下载结果，列表导出完成后直接下载
   */
  function trackTask(id: string, trackOptions?: { autoDownload?: boolean }) {
    trackedIds.add(id)
    if (trackOptions?.autoDownload) {
      autoDownloadIds.add(id)
    }
    markTaskStarted()
    refreshFor(id)
  }

  /**
   * 写入接口返回的最新任务，代替一次列表读取；结束的任务照常提示结果和刷新附件
   *
   * @param task 取消、确认或心跳接口返回的任务
   */
  function applyTask(task: SystemTaskResult) {
    handleFinishedTasks([task])

    if (!hasTask(task.id)) {
      // 进行中的任务本来就排在最前，下次读取时按后端顺序重排
      tasks.value = [task, ...tasks.value]
      return
    }
    tasks.value = tasks.value.map(item => item.id === task.id
      ? task
      : item)
  }

  /**
   * 通知后端取消任务，用返回的任务更新列表；请求失败时重新读取，列表以后端的任务状态为准
   *
   * @param id 任务 ID
   */
  async function cancelTask(id: string) {
    const current = identity.value

    try {
      const task = await fetchTaskCancel(id)

      if (current === identity.value) {
        applyTask(task)
      }
    }
    catch (error) {
      void refresh()
      throw error
    }
  }

  /** 有任务发起时更新发起时间，任务入口据此滑出 */
  function markTaskStarted() {
    lastStartedAt.value = Date.now()
  }

  /** 打开任务面板时读取还没读取过的任务列表，已结束的任务只在这里用到；首次读取还在进行时等它返回 */
  function ensureTasksLoaded() {
    if (!loaded && !refreshGuard.loading.value) {
      void refresh()
    }
  }

  /**
   * 列表中是否已有这个任务
   *
   * @param id 任务 ID
   */
  function hasTask(id: string) {
    return tasks.value.some(task => task.id === id)
  }

  /** 当前身份读过列表，或还有本页跟踪的任务；断线补查只在这时有意义 */
  function hasTaskState() {
    return loaded || trackedIds.size > 0
  }

  /**
   * 清除已结束的任务
   *
   * @param ids 任务 ID
   */
  async function clearTasks(ids: string[]) {
    if (ids.length === 0) {
      return
    }
    await fetchTaskClear(ids)
    tasks.value = tasks.value.filter(task => !ids.includes(task.id))
  }

  /**
   * 按索引下载任务的指定成品文件
   *
   * @param task 后台任务
   * @param index 成品文件在列表中的索引，从 0 开始
   */
  async function downloadResultFile(task: SystemTaskResult, index: number) {
    try {
      const files = taskResultFilesOf(task)

      const { blob, fileName } = await fetchTaskResultFile(task.id, index)

      saveFileBlob(blob, fileName ?? files[index]?.name ?? resultFileName(task))
    }
    catch (error) {
      toastRequestError(error)
      void refresh()
    }
  }

  /**
   * 下载任务结果，有多个分包时按顺序逐个下载
   *
   * @param task 有结果文件的任务
   */
  async function downloadResult(task: SystemTaskResult) {
    try {
      const files = taskResultFilesOf(task)

      if (files.length > 1) {
        for (let index = 0; index < files.length; index++) {
          // oxlint-disable-next-line no-await-in-loop -- 逐个下载分包，避免同时发起过多下载请求
          const { blob, fileName } = await fetchTaskResultFile(task.id, index)

          saveFileBlob(blob, fileName ?? files[index]!.name)
        }
        return
      }
      if (files.length === 1 && (task.resultFiles?.length ?? 0) > 0) {
        const { blob, fileName } = await fetchTaskResultFile(task.id, 0)

        saveFileBlob(blob, fileName ?? files[0]!.name)
        return
      }

      const { blob, fileName } = await fetchTaskResult(task.id)

      saveFileBlob(blob, fileName ?? resultFileName(task))
    }
    catch (error) {
      toastRequestError(error)
      void refresh()
    }
  }

  /** 清空任务并丢弃进行中的读取结果，身份变化时调用 */
  function reset() {
    tasks.value = []
    loaded = false
    pendingChanges.clear()
    trackedIds.clear()
    autoDownloadIds.clear()
    // 旧身份还没返回的读取作废，不再推迟新身份的推送
    refreshGuard.invalidate()
  }

  return {
    tasks,
    activeTasks,
    finishedTasks,
    lastStartedAt,
    loading: refreshGuard.loading,
    refresh,
    trackTask,
    applyTask,
    cancelTask,
    markTaskStarted,
    ensureTasksLoaded,
    hasTask,
    hasTaskState,
    handleTaskSignal,
    clearTasks,
    downloadResult,
    downloadResultFile,
    reset,
  }
}

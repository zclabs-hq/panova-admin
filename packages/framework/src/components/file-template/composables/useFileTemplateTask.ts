import type { SystemTaskResult } from '@panova/framework/service/api'
import { isTaskActive, TASK_STATUS } from '@panova/framework/enums'
import { fetchTaskById } from '@panova/framework/service/api'
import { authRequestRevision, ensureCurrentAuthRequestRevision, peekAuthRequestRevision } from '@panova/framework/service/auth-request-revision'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useBackgroundTaskStore } from '@panova/framework/stores/background-task'
import { useMessageInboxStore } from '@panova/framework/stores/message-inbox'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { useIntervalFn } from '@vueuse/core'
import { computed, onScopeDispose, shallowRef, watch } from 'vue'

/** 推送断连或任务尚未进入列表时的补查间隔 */
const TASK_POLL_INTERVAL_MS = 2_000

/** 提交成功后的处理 */
export interface FileTemplateTaskOptions {
  /** 任务提交后的成功提示，在弹框内跟踪进度时可省略 */
  message?: string
  /** 任务完成后是否在本页自动下载结果 */
  autoDownload?: boolean
  /** 提交后是否立即关闭弹框并弹出提示，默认开启 */
  closeOnSubmit?: boolean
}

/**
 * 提交导入或导出任务，可在提交后关闭弹框，也可留在弹框内跟踪进度
 *
 * 切换登录身份时关闭弹框，提交的任务只登记到发起时的身份下
 *
 * @param close 关闭弹框
 * @returns 提交状态和提交方法
 */
export function useFileTemplateTask(close: () => void) {
  const tasks = useBackgroundTaskStore()

  const { state: submitting } = useBoolean()

  watch(authRequestRevision, close, { flush: 'sync' })

  /**
   * 调用业务接口登记后台任务
   *
   * @param request 业务提交回调，返回任务 ID
   * @param options 成功提示、自动下载及是否立即关闭弹框
   * @returns 登记成功时返回任务 ID，否则返回 undefined
   */
  async function submitTask(request: () => Promise<string>, options: FileTemplateTaskOptions): Promise<string | undefined> {
    // 1. 防止重复提交，并记住发起时的登录身份
    if (submitting.value)
      return undefined

    const revision = peekAuthRequestRevision()

    submitting.value = true
    try {
      // 2. 将任务登记到提交时的账号下，关闭弹框后也继续跟踪进度
      const taskId = await request()

      ensureCurrentAuthRequestRevision(revision)
      tasks.trackTask(taskId, { autoDownload: options.autoDownload })
      if (options.closeOnSubmit !== false) {
        if (options.message)
          toast.success(options.message)
        close()
      }
      return taskId
    }
    catch (error) {
      toastRequestError(error)
      return undefined
    }
    finally {
      // 3. 提交结束后恢复按钮状态
      submitting.value = false
    }
  }

  return { submitting, submitTask }
}

/**
 * 在弹框内跟踪单个任务，推送断开或任务未出现在列表时主动查询详情
 *
 * @returns 当前任务快照、启动追踪与重置方法
 */
export function useTrackedBackgroundTask() {
  const tasks = useBackgroundTaskStore()

  const inbox = useMessageInboxStore()

  const guard = useRaceGuard()

  const taskId = shallowRef('')

  const snapshot = shallowRef<Nullable<SystemTaskResult>>(null)

  /** 从全局列表取得同一任务，列表通过 SSE 更新进度 */
  const storeTask = computed(() => {
    if (!taskId.value)
      return null
    return tasks.tasks.find(entry => entry.id === taskId.value) ?? null
  })

  /** 优先显示已结束的状态，详情和列表都已结束时以详情为准 */
  const currentTask = computed<Nullable<SystemTaskResult>>(() => {
    const polled = snapshot.value

    const listed = storeTask.value

    if (!polled)
      return listed
    if (!listed)
      return polled
    if (!isTaskActive(polled.status))
      return polled
    if (!isTaskActive(listed.status))
      return listed
    // 任务未结束时优先显示运行中的记录，状态相同时比较已处理数量
    if (listed.status === TASK_STATUS.RUNNING && polled.status !== TASK_STATUS.RUNNING)
      return listed
    if (polled.status === TASK_STATUS.RUNNING && listed.status !== TASK_STATUS.RUNNING)
      return polled
    return listed.succeeded + listed.failed >= polled.succeeded + polled.failed
      ? listed
      : polled
  })

  /** 首次跟踪、推送中断或任务结束时查询完整详情 */
  async function refresh() {
    const id = taskId.value

    const revision = peekAuthRequestRevision()

    if (!id)
      return

    await guard.run(async (isStale) => {
      try {
        const latest = await fetchTaskById(id)

        if (!isStale() && revision === peekAuthRequestRevision() && id === taskId.value)
          snapshot.value = latest
      }
      catch {
        // 推送断开后若查询失败，保留当前进度，等待下一次推送或轮询
      }
    })
  }

  const { pause: stopPolling, resume: startPolling } = useIntervalFn(() => {
    if (!taskId.value) {
      stopPolling()
      return
    }

    const task = currentTask.value

    if (task && !isTaskActive(task.status)) {
      stopPolling()
      return
    }

    // 推送可用且列表中已有进行中任务时，由推送更新进度，避免重复拉取
    if (inbox.connected && storeTask.value && isTaskActive(storeTask.value.status))
      return
    // 轮询不覆盖仍在途的详情，终态推送仍可主动补查
    if (!guard.loading.value)
      void refresh()
  }, TASK_POLL_INTERVAL_MS, { immediate: false })

  /**
   * 开始跟踪任务，立即查询详情，推送断开时再轮询
   *
   * @param id 任务 ID
   */
  function track(id: string) {
    reset()
    taskId.value = id
    void refresh()
    startPolling()
  }

  /** 停止追踪并清空任务快照 */
  function reset() {
    stopPolling()
    guard.invalidate()
    taskId.value = ''
    snapshot.value = null
  }

  // 收到任务结束通知后再查一次详情，补齐错误明细和结果文件
  const taskSignalListener = inbox.onTaskChanged((raw) => {
    if (!taskId.value)
      return
    try {
      const parsed: unknown = JSON.parse(raw)

      if (typeof parsed !== 'object' || parsed === null)
        return
      if (Reflect.get(parsed, 'id') !== taskId.value)
        return

      const status = Reflect.get(parsed, 'status')

      if (typeof status === 'string' && status !== TASK_STATUS.PENDING && status !== TASK_STATUS.RUNNING)
        void refresh()
    }
    catch {
      // 忽略格式异常的推送消息
    }
  })

  onScopeDispose(() => {
    taskSignalListener.off()
    reset()
  })

  watch(currentTask, (task) => {
    if (task && !isTaskActive(task.status))
      stopPolling()
  })

  watch(authRequestRevision, reset, { flush: 'sync' })

  return {
    taskId,
    task: currentTask,
    refresh,
    track,
    reset,
  }
}

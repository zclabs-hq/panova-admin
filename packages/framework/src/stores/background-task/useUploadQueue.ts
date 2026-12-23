import type { FileUploadPrepareResult, SystemTaskResult } from '@panova/framework/service/api'
import type { ComputedRef, Ref } from 'vue'
import type { AcceptedUpload, AttachmentUploadEntry, AttachmentUploadOwner, AttachmentUploadProgress, UploadBatch } from './upload-entry'
import { FILE_UPLOAD_MODE, isTaskActive, TASK_TYPE_SOURCE } from '@panova/framework/enums'
import { t } from '@panova/framework/locales'
import {
  fetchFileDirectUpload,
  fetchTaskFileUploadComplete,
  fetchTaskFileUploadPrepare,
  fetchTaskFileUploadReceive,
  fetchTaskHeartbeat,
} from '@panova/framework/service/api'
import { BizError } from '@panova/framework/service/request-error'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { isPresent } from '@panova/utils/value'
import { isCancel } from 'axios'
import { chunk } from 'es-toolkit'
import { computed, ref } from 'vue'
import { attachmentOwnerKey, isUploadPending } from './upload-entry'

/** 浏览器上传期间向后端报告仍在进行的间隔，后端超过 5 分钟没有心跳判为中断 */
const HEARTBEAT_MS = 30_000

/** 直传时同时上传的文件数 */
const DIRECT_UPLOAD_CONCURRENCY = 3

/** 上传队列依赖的任务列表能力 */
interface UseUploadQueueOptions {
  /** 当前登录身份的键，身份变化后丢弃迟到的结果 */
  identity: Ref<string> | ComputedRef<string>
  /** 有任务发起时更新发起时间 */
  markTaskStarted: () => void
  /** 跟踪本页发起的任务并读取列表 */
  trackTask: (id: string) => void
  /** 写入接口返回的最新任务 */
  applyTask: (task: SystemTaskResult) => void
  /** 通知后端取消任务并更新列表 */
  cancelTask: (id: string) => Promise<void>
  /** 读取最新的任务列表 */
  refresh: () => Promise<void>
}

/**
 * 附件上传队列：批次拆分、直传与后端接收、心跳和重试
 *
 * @param options 登录身份和任务列表能力
 */
export function useUploadQueue(options: UseUploadQueueOptions) {
  const { identity, markTaskStarted, trackTask, applyTask, cancelTask, refresh } = options

  /** 上传队列，按加入顺序排列 */
  const uploadEntries = ref<AttachmentUploadEntry[]>([])

  /** 前端批次，按批次序号保存 */
  const batches = new Map<number, UploadBatch>()

  /** 批次和文件的递增序号 */
  let nextKey = 0

  /** 当前页面还有没传完的文件 */
  const hasPendingUploads = computed(() => uploadEntries.value.some(isUploadPending))

  /**
   * 判断批次的结果是否还应处理：未取消，且登录身份没有变化
   *
   * @param batch 上传批次
   */
  function isBatchLive(batch: UploadBatch) {
    return !batch.controller.signal.aborted && batch.identity === identity.value
  }

  /**
   * 还有文件没传完的批次
   *
   * @param predicate 按文件筛选
   * @returns 符合条件、还没传完的文件所属的批次
   */
  function findPendingBatches(predicate: (entry: AttachmentUploadEntry) => boolean): UploadBatch[] {
    const keys = new Set(uploadEntries.value.filter(entry => isUploadPending(entry) && predicate(entry)).map(entry => entry.batchKey))

    return [...keys].flatMap(key => batches.get(key) ?? [])
  }

  /**
   * 修改队列中的文件；文件已被移除时忽略
   *
   * @param key 文件序号
   * @param patch 要修改的字段
   */
  function patchEntry(key: number, patch: Partial<AttachmentUploadEntry>) {
    const entry = uploadEntries.value.find(item => item.key === key)

    if (entry) {
      Object.assign(entry, patch)
    }
  }

  /**
   * 替换上传队列并清理没有剩余文件的批次；批次还有文件时保留，重试要用它的单据和附件类型
   *
   * @param next 新的队列
   */
  function replaceEntries(next: AttachmentUploadEntry[]) {
    uploadEntries.value = next

    const live = new Set(next.map(entry => entry.batchKey))

    for (const key of batches.keys()) {
      if (!live.has(key)) {
        batches.delete(key)
      }
    }
  }

  /**
   * 上传和确认期间定时向后端报告仍在进行；后端报告任务已不在进行时停止本批上传
   *
   * @param batch 上传批次
   * @param taskId 本批的任务 ID
   * @returns 定时器，本批的上传和确认结束后清除
   */
  function startHeartbeat(batch: UploadBatch, taskId: string): ReturnType<typeof setInterval> {
    return setInterval(async () => {
      if (!isBatchLive(batch)) {
        return
      }
      try {
        const task = await fetchTaskHeartbeat(taskId)

        if (!isTaskActive(task.status) && isBatchLive(batch)) {
          abortBatch(batch)
          applyTask(task)
        }
      }
      catch {
        // 心跳失败不打断上传，后端超过 5 分钟没有心跳时判为中断
      }
    }, HEARTBEAT_MS)
  }

  /**
   * 停止本批上传，移除还没传完的文件；进行中的请求随即中止，心跳由执行本批的流程清除
   *
   * @param batch 上传批次
   */
  function abortBatch(batch: UploadBatch) {
    batch.controller.abort()
    replaceEntries(uploadEntries.value.filter(entry => entry.batchKey !== batch.key || !isUploadPending(entry)))
  }

  /**
   * 记录上传失败原因，后端拒绝标记为不合格，可重试错误标记为失败
   * 直传重试时重新获取上传地址
   *
   * @param key 文件序号
   * @param error 上传抛出的错误
   */
  function failEntry(key: number, error: unknown) {
    if (error instanceof BizError && !error.retryable) {
      patchEntry(key, { status: 'rejected', reason: error.message })
      return
    }
    patchEntry(key, {
      status: 'failed',
      reason: t('task.upload.networkFailed'),
    })
  }

  /**
   * 按上传方式发送一个文件：直传写入预签名地址，后端接收用 multipart 交给任务登记
   *
   * @param batch 上传批次
   * @param prepared 准备结果，提供上传方式和任务 ID
   * @param acceptedFile 准备通过的文件
   */
  function sendFile(batch: UploadBatch, prepared: FileUploadPrepareResult, acceptedFile: AcceptedUpload) {
    const { entry, outcome } = acceptedFile

    const transfer = {
      signal: batch.controller.signal,
      onProgress: (percent: number) => patchEntry(entry.key, { percent }),
    }

    if (prepared.mode === FILE_UPLOAD_MODE.PRESIGNED_PUT) {
      if (!outcome.url) {
        return Promise.reject(new Error(t('task.upload.networkFailed')))
      }
      return fetchFileDirectUpload(outcome.url, outcome.headers ?? {}, entry.file, transfer)
    }
    return fetchTaskFileUploadReceive(entry.file, { taskId: prepared.taskId, taskIndex: outcome.index }, transfer)
  }

  /**
   * 上传准备通过的文件：直传时并发写入对象存储；后端接收时逐个上传，避免大文件并发占满带宽，取消时也能停在当前文件
   * 单个文件失败不影响其他文件，本批取消或身份变化后停止
   *
   * @param batch 上传批次
   * @param prepared 准备结果
   * @param accepted 准备通过的文件
   */
  async function transferFiles(batch: UploadBatch, prepared: FileUploadPrepareResult, accepted: AcceptedUpload[]) {
    // 1. 按上传方式决定并发数，后端接收时每次只上传一个文件
    const queue = [...accepted]

    const concurrency = prepared.mode === FILE_UPLOAD_MODE.PRESIGNED_PUT
      ? DIRECT_UPLOAD_CONCURRENCY
      : 1

    /** 从队列逐个取文件，上传成功后等待后端确认 */
    async function work() {
      for (let next = queue.shift(); next && isBatchLive(batch); next = queue.shift()) {
        patchEntry(next.entry.key, { status: 'uploading' })
        try {
          // oxlint-disable-next-line no-await-in-loop -- 每个上传循环一次处理一个文件，并发数由同时运行的循环数决定
          await sendFile(batch, prepared, next)
          patchEntry(next.entry.key, { status: 'confirming', percent: 100 })
        }
        catch (error) {
          if (!isBatchLive(batch) || isCancel(error)) {
            return
          }
          failEntry(next.entry.key, error)
        }
      }
    }

    // 2. 启动指定数量的上传循环，共用同一个文件队列
    await Promise.all(Array.from({
      length: Math.min(concurrency, queue.length),
    }, () => work()))
  }

  /**
   * 确认本批上传：后端核对直传的文件并登记，结束任务后按结果更新等待确认的文件
   *
   * @param batch 上传批次
   * @param taskId 本批的任务 ID
   */
  async function completeBatch(batch: UploadBatch, taskId: string) {
    // 已在上传阶段失败的文件保留原状态
    const confirming = uploadEntries.value.filter(entry => entry.batchKey === batch.key && entry.status === 'confirming')

    try {
      // 1. 请求后端确认整批结果，取消或身份变化后不再更新队列
      const task = await fetchTaskFileUploadComplete(taskId)

      if (!isBatchLive(batch)) {
        return
      }

      // 2. 确认接口已返回结束后的任务，直接写入列表并刷新附件，不再读取列表
      applyTask(task)

      // 3. 按批内序号更新文件
      const outcomes = new Map((task.result?.files ?? []).map(file => [file.index, file]))

      confirming.forEach((entry) => {
        const outcome = outcomes.get(entry.index)

        // 有文件 ID 才算登记成功；没有结果说明任务已在别处取消或判为中断，文件没有登记，可以重试
        if (outcome?.fileId) {
          patchEntry(entry.key, { status: 'done', fileId: outcome.fileId })
          return
        }
        patchEntry(entry.key, outcome?.reason
          ? {
              status: 'rejected',
              reason: outcome.reason,
            }
          : {
              status: 'failed',
              reason: isPresent(task.errorMessage)
                ? task.errorMessage
                : t('task.upload.networkFailed'),
            })
      })
    }
    catch (error) {
      if (!isBatchLive(batch) || isCancel(error)) {
        return
      }

      // 确认请求失败时，等待确认的文件都标为失败，任务状态以后端为准
      confirming.forEach(entry => failEntry(entry.key, error))
      void refresh()
    }
  }

  /**
   * 执行一批上传：准备、上传、确认；准备阶段不合格的文件直接标出原因
   *
   * @param batch 上传批次
   * @param batchEntries 本批文件，顺序即准备时的序号
   */
  async function runBatch(batch: UploadBatch, batchEntries: AttachmentUploadEntry[]) {
    // 1. 创建上传任务并校验文件，读取后端给出的上传方式或拒绝原因
    let prepared: FileUploadPrepareResult

    try {
      prepared = await fetchTaskFileUploadPrepare({
        ...batch.owner,
        category: batch.category,
        files: batchEntries.map(entry => ({ name: entry.file.name, size: entry.file.size })),
      }, batch.controller.signal)
    }
    catch (error) {
      if (isBatchLive(batch) && !isCancel(error)) {
        batchEntries.forEach(entry => failEntry(entry.key, error))
        toastRequestError(error)
      }
      return
    }
    if (!isBatchLive(batch)) {
      return
    }

    // 2. 将文件关联到本批任务，标记被拒绝的文件；全部被拒绝时后端已结束任务
    const { taskId } = prepared

    batch.taskId = taskId
    batchEntries.forEach(entry => patchEntry(entry.key, { taskId }))
    trackTask(taskId)

    const accepted = prepared.files.flatMap((outcome): AcceptedUpload[] => {
      const entry = batchEntries.find(item => item.index === outcome.index)

      if (!entry) {
        return []
      }
      if (outcome.reason) {
        patchEntry(entry.key, { status: 'rejected', reason: outcome.reason })
        return []
      }
      return [
        { entry, outcome },
      ]
    })

    if (accepted.length === 0) {
      return
    }

    // 3. 上传文件并确认结果，期间定时发送心跳，退出时停止心跳
    const heartbeat = startHeartbeat(batch, taskId)

    try {
      await transferFiles(batch, prepared, accepted)
      if (isBatchLive(batch)) {
        await completeBatch(batch, taskId)
      }
    }
    finally {
      clearInterval(heartbeat)
    }
  }

  /**
   * 上传一组文件到单据：按每批上限拆成多条上传任务，依次执行
   *
   * @param owner 附件所属单据
   * @param files 选中或拖入的文件
   * @param uploadOptions 附件类型和每批上限
   * @param uploadOptions.category 附件类型编码，业务没有声明附件类型时不传
   * @param uploadOptions.maxFiles 每批最多的文件数
   */
  async function upload(owner: AttachmentUploadOwner, files: File[], uploadOptions: { category?: string, maxFiles: number }) {
    // 1. 固定发起时的登录身份和单据，后续批次沿用同一归属
    const current = identity.value

    if (!current || files.length === 0) {
      return
    }

    const ownerKey = attachmentOwnerKey(owner)

    // 2. 按单批上限拆分文件，先把所有批次加入队列，便于用户查看等待状态
    const groups = chunk(files, uploadOptions.maxFiles).map((batchFiles) => {
      const batch: UploadBatch = {
        key: ++nextKey,
        owner,
        category: uploadOptions.category,
        identity: current,
        controller: new AbortController(),
      }

      const batchEntries = batchFiles.map((file, index): AttachmentUploadEntry => ({
        key: ++nextKey,
        batchKey: batch.key,
        index,
        ownerKey,
        file,
        status: 'waiting',
        percent: 0,
      }))

      batches.set(batch.key, batch)
      uploadEntries.value.push(...batchEntries)
      return { batch, batchEntries }
    })

    // 3. 依次执行各批次，已取消或身份已变化的批次跳过
    markTaskStarted()
    for (const { batch, batchEntries } of groups) {
      if (isBatchLive(batch)) {
        // oxlint-disable-next-line no-await-in-loop -- 批次依次执行，每批对应一条任务
        await runBatch(batch, batchEntries)
      }
    }
  }

  /**
   * 把同一批中失败的文件合成新的一批重新上传，对应一条新任务
   *
   * @param failed 失败的文件
   */
  function retryUploads(failed: AttachmentUploadEntry[]) {
    // 原批次，新批次沿用它的单据和附件类型
    const batch = failed[0] && batches.get(failed[0].batchKey)

    if (!batch) {
      return
    }

    const keys = new Set(failed.map(entry => entry.key))

    replaceEntries(uploadEntries.value.filter(entry => !keys.has(entry.key)))
    void upload(batch.owner, failed.map(entry => entry.file), { category: batch.category, maxFiles: failed.length })
  }

  /**
   * 重新上传失败的文件，作为新的一批
   *
   * @param key 文件序号
   */
  function retryUpload(key: number) {
    retryUploads(uploadEntries.value.filter(entry => entry.key === key && entry.status === 'failed'))
  }

  /**
   * 从队列中移除文件；进行中的文件不能单独移除
   *
   * @param key 文件序号
   */
  function removeUpload(key: number) {
    replaceEntries(uploadEntries.value.filter(item => item.key !== key || isUploadPending(item)))
  }

  /**
   * 取消一批上传；已登记任务时通知后端结束
   *
   * @param batch 上传批次
   */
  async function cancelBatch(batch: UploadBatch) {
    abortBatch(batch)
    if (batch.taskId) {
      await cancelTask(batch.taskId)
    }
  }

  /**
   * 取消单据进行中的全部上传
   *
   * @param ownerKey 所属单据的键
   */
  function cancelOwnerUploads(ownerKey: string) {
    findPendingBatches(entry => entry.ownerKey === ownerKey).forEach(batch => void cancelBatch(batch))
  }

  /**
   * 停止任务对应的本页上传批次，不通知后端，由调用方统一取消任务
   *
   * @param taskId 任务 ID
   */
  function abortTaskUploads(taskId: string) {
    findPendingBatches(entry => entry.taskId === taskId).forEach(abortBatch)
  }

  /**
   * 清除单据队列中已完成的文件
   *
   * @param ownerKey 所属单据的键
   */
  function clearDoneUploads(ownerKey: string) {
    replaceEntries(uploadEntries.value.filter(item => item.ownerKey !== ownerKey || item.status !== 'done'))
  }

  /**
   * 本页内存中的上传进度；不是本页发起的上传没有字节进度
   *
   * @param task 上传任务
   */
  function getUploadProgress(task: SystemTaskResult): AttachmentUploadProgress | undefined {
    const taskEntries = task.type === TASK_TYPE_SOURCE.SYSTEM_FILE_UPLOAD
      ? uploadEntries.value.filter(entry => entry.taskId === task.id)
      : []

    if (taskEntries.length === 0) {
      return undefined
    }
    return {
      percent: Math.round(taskEntries.reduce((sum, entry) => sum + entry.percent, 0) / taskEntries.length),
      current: taskEntries.find(entry => entry.status === 'uploading')?.file.name,
    }
  }

  /**
   * 本页发起的上传中失败、可以重试的文件
   *
   * @param task 上传任务
   */
  function getRetryableUploads(task: SystemTaskResult): AttachmentUploadEntry[] {
    return uploadEntries.value.filter(entry => entry.taskId === task.id && entry.status === 'failed')
  }

  /**
   * 还在上传、任务列表里还没有对应任务的批次数，避免两次读取之间误判为全部结束
   *
   * @param listedIds 列表中已有的任务 ID
   * @returns 未出现在列表中的进行中批次数
   */
  function countUnlistedBatches(listedIds: Set<string>): number {
    return new Set(uploadEntries.value
      .filter(entry => isUploadPending(entry) && !(entry.taskId && listedIds.has(entry.taskId)))
      .map(entry => entry.batchKey)).size
  }

  /** 停止全部上传并清空队列，身份变化时调用；旧身份的任务由后端按心跳判为中断 */
  function reset() {
    batches.forEach(batch => batch.controller.abort())
    batches.clear()
    uploadEntries.value = []
  }

  return {
    uploadEntries,
    hasPendingUploads,
    upload,
    retryUpload,
    retryUploads,
    removeUpload,
    clearDoneUploads,
    cancelOwnerUploads,
    abortTaskUploads,
    getUploadProgress,
    getRetryableUploads,
    countUnlistedBatches,
    reset,
  }
}

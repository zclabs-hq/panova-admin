import type { BusinessFileOwnerParams, SystemFileResult } from '@panova/framework/service/api'
import type { AttachmentUploadEntry } from '@panova/framework/stores/background-task'
import { useDeleteAction } from '@panova/framework/composables/table-page'
import { FILE_TYPE } from '@panova/framework/enums'
import {
  BUSINESS_FILE_THUMBNAIL_BATCH_SIZE,
  fetchBusinessFileContent,
  fetchBusinessFileDelete,
  fetchBusinessFileOptions,
  fetchBusinessFiles,
  fetchBusinessFileThumbnails,
} from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { attachmentListKey, attachmentOwnerKey, isUploadFailed, useBackgroundTaskStore } from '@panova/framework/stores/background-task'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { formatFileSize, saveFileBlob } from '@panova/utils/file'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { difference, union, uniqBy } from 'es-toolkit'
import { computed, nextTick, onDeactivated, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFilePreview } from './composables/useFilePreview'

/** 附件所属的业务模块与类型，与后端 FileBusinessType 对应，每个业务只定义一次 */
export interface BusinessAttachmentType {
  /** 业务模块，例如 sales */
  module: string
  /** 模块内的业务类型，例如 order */
  type: string
}

/** 打开附件弹框的单据 */
export interface BusinessAttachmentOwner {
  /** 业务记录 ID */
  id: string
  /** 业务单号，用于标题展示和附件登记 */
  no?: string
}

/** 附件列表的显示方式 */
export type AttachmentViewMode = 'list' | 'grid'

/** 拖入或选择后等待开始上传的文件 */
export interface AttachmentPendingFile {
  /** 列表键，由文件名、大小和修改时间组成，同一文件重复拖入时只保留一份 */
  key: string
  /** 浏览器文件 */
  file: File
}

/** 列表页签中“全部”的值 */
const ATTACHMENT_ALL_CATEGORIES = '__all__'

/** 列表页签中“未分类”的值，业务声明了附件类型时出现 */
const ATTACHMENT_UNCATEGORIZED = '__none__'

/** 一兆字节，换算打包上限 */
const MIB = 1024 * 1024

/**
 * 管理单据附件列表、上传、下载和删除，单据权限由后端校验
 * 上传队列全局保存，关闭弹框后继续执行
 *
 * @param attachmentType 业务模块与类型
 */
export function useBusinessAttachment(attachmentType: BusinessAttachmentType) {
  const { t } = useI18n()

  /** 用于判断上传和删除权限 */
  const auth = useAuthStore()

  /** 上传队列与打包任务 */
  const taskStore = useBackgroundTaskStore()

  /** 关闭弹框时清理附件查询缓存 */
  const queryClient = useQueryClient()

  /** 附件弹框的开关 */
  const { state: open, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

  /** 正在提交打包任务 */
  const { state: zipping, setValue: setZipping } = useBoolean()

  /** 当前正在下载的附件或模板 ID，同一时间只下载一个 */
  const downloadingId = shallowRef<string>()

  /** 当前查看附件的单据 */
  const owner = shallowRef<BusinessAttachmentOwner>()

  /** 列表当前页签：全部、未分类或某个附件类型 */
  const activeCategory = ref(ATTACHMENT_ALL_CATEGORIES)

  /** 按文件名搜索 */
  const keyword = ref('')

  /** 列表或网格 */
  const viewMode = ref<AttachmentViewMode>('list')

  /** 已勾选的文件 ID */
  const selectedIds = ref<string[]>([])

  /** 新上传文件的附件类型，空表示不分类 */
  const uploadCategory = ref<string>()

  /** 待上传的文件，点“开始上传”后才加入上传队列 */
  const pendingFiles = shallowRef<AttachmentPendingFile[]>([])

  /** 进行中的下载和缩略图请求，关闭弹框时统一取消 */
  const controllers = new Set<AbortController>()

  /** 尚未释放的下载地址的释放方法，页面销毁时统一释放 */
  const downloadReleases = new Set<() => void>()

  /** 图片附件的缩略图 data URL，按文件 ID 保存 */
  const thumbnails = shallowRef<Record<string, string>>({})

  /** 本次查看已请求过缩略图的文件，失败后不重复请求 */
  const thumbnailAttempts = new Set<string>()

  /** 当前用户能否上传附件 */
  const canUpload = computed(() => auth.hasPerm('sys:business-file:upload'))

  /** 当前用户能否删除附件 */
  const canDelete = computed(() => auth.hasPerm('sys:business-file:delete'))

  /** 当前单据对应的附件接口参数 */
  const ownerParams = computed<BusinessFileOwnerParams | undefined>(() => owner.value && {
    businessModule: attachmentType.module,
    businessType: attachmentType.type,
    businessId: owner.value.id,
  })

  /** 当前单据在上传队列中的键 */
  const ownerKey = computed(() => ownerParams.value
    ? attachmentOwnerKey(ownerParams.value)
    : '')

  /** 仅在弹框打开且已选单据时读取附件 */
  const listKey = computed(() => attachmentListKey({
    businessModule: attachmentType.module,
    businessType: attachmentType.type,
    businessId: owner.value?.id ?? '',
  }))

  const query = useQuery({
    queryKey: listKey,
    staleTime: 0,
    enabled: computed(() => open.value && ownerParams.value != null),
    queryFn: ({ signal }) => fetchBusinessFiles(requireOwnerParams(), signal),
  })

  /** 附件类型、生效的模板和上传、打包上限，打开弹框时读取一次 */
  const optionsQuery = useQuery({
    queryKey: computed(() => [...listKey.value, 'options']),
    staleTime: 0,
    enabled: computed(() => open.value && ownerParams.value != null),
    queryFn: ({ signal }) => fetchBusinessFileOptions(requireOwnerParams(), signal),
  })

  /** 当前单据的有效附件 */
  const files = computed(() => query.data.value ?? [])

  /** 业务声明的附件类型 */
  const categories = computed(() => optionsQuery.data.value?.categories ?? [])

  /** 附件类型编码到显示名称 */
  const categoryNames = computed(() => new Map(categories.value.map(category => [category.name, category.displayName])))

  /**
   * 判断附件是否未分类：没有附件类型，或类型已不在业务声明中
   * @param file 附件
   */
  function isUncategorized(file: SystemFileResult) {
    return !file.category || !categoryNames.value.has(file.category)
  }

  /** 列表页签：全部、各附件类型和未分类，带数量；业务没有声明附件类型时不显示页签 */
  const categoryTabs = computed(() => {
    if (categories.value.length === 0) {
      return []
    }

    const uncategorized = files.value.filter(isUncategorized).length

    return [
      {
        value: ATTACHMENT_ALL_CATEGORIES,
        label: t('common.all'),
        count: files.value.length,
      },
      ...categories.value.map(category => ({
        value: category.name,
        label: category.displayName,
        count: files.value.filter(file => file.category === category.name).length,
      })),
      ...(uncategorized > 0
        ? [
            {
              value: ATTACHMENT_UNCATEGORIZED,
              label: t('file.attachment.uncategorized'),
              count: uncategorized,
            },
          ]
        : []),
    ]
  })

  /** 当前页签和搜索条件下的附件 */
  const visibleFiles = computed(() => {
    const term = keyword.value.trim().toLowerCase()

    return files.value.filter((file) => {
      if (term && !file.originalName.toLowerCase().includes(term)) {
        return false
      }
      if (activeCategory.value === ATTACHMENT_ALL_CATEGORIES) {
        return true
      }
      if (activeCategory.value === ATTACHMENT_UNCATEGORIZED) {
        return isUncategorized(file)
      }
      return file.category === activeCategory.value
    })
  })

  /** 已勾选的附件 */
  const selectedFiles = computed(() => files.value.filter(file => selectedIds.value.includes(file.id)))

  /** 已勾选附件的总大小 */
  const selectedBytes = computed(() => selectedFiles.value.reduce((sum, file) => sum + file.sizeBytes, 0))

  /** 勾选栏的说明，如“已选 3 个文件 · 22.1 MB” */
  const selectionSummary = computed(() => t('file.attachment.selection', {
    count: selectedFiles.value.length,
    size: formatFileSize(selectedBytes.value),
  }))

  /** 当前单据的上传队列 */
  const uploads = computed<AttachmentUploadEntry[]>(() => taskStore.uploadEntries.filter(entry => entry.ownerKey === ownerKey.value))

  /** 上传队列各状态的数量 */
  const uploadCounts = computed(() => ({
    done: uploads.value.filter(entry => entry.status === 'done').length,
    active: uploads.value.filter(entry => entry.status === 'uploading' || entry.status === 'confirming').length,
    waiting: uploads.value.filter(entry => entry.status === 'waiting').length,
    failed: uploads.value.filter(isUploadFailed).length,
  }))

  /** 当前单据有进行中或等待的上传 */
  const uploading = computed(() => uploadCounts.value.active + uploadCounts.value.waiting > 0)

  /** 待上传文件的总大小 */
  const pendingSize = computed(() => pendingFiles.value.reduce((sum, pending) => sum + pending.file.size, 0))

  /** 上传规则提示，大小和数量取自上传设置 */
  const uploadRule = computed(() => optionsQuery.data.value
    ? t('file.attachment.uploadRule', { size: optionsQuery.data.value.maxSizeMb, count: optionsQuery.data.value.maxFiles })
    : '')

  /** 删除确认，成功后刷新列表并清除勾选 */
  const remove = useDeleteAction<SystemFileResult>({
    api: ids => fetchBusinessFileDelete({
      ...requireOwnerParams(),
      ids,
    }),
    selectedIds: () => selectedIds.value,
    message: row => t('common.deleteConfirm', {
      target: t('file.attachment.title'),
      name: row?.originalName ?? '',
    }),
    selectedMessage: count => t('file.deleteMany', { count }),
    onSuccess: async () => {
      selectedIds.value = []
      await query.refetch()
    },
  })

  /** 取得当前单据的附件查询参数，未选择单据时拒绝请求 */
  function requireOwnerParams() {
    if (!ownerParams.value)
      throw new Error(t('file.attachment.ownerMissing'))
    return ownerParams.value
  }

  /** 预览时由业务接口复核附件和订单的归属 */
  const preview = useFilePreview((file, signal) => fetchBusinessFileContent(file.id, requireOwnerParams(), signal))

  /**
   * 打开指定单据的附件弹框
   * @param target 当前单据
   */
  function show(target: BusinessAttachmentOwner) {
    cancelRequests()
    // 仅清理当前单据未被其他页面使用的旧列表和选项
    queryClient.removeQueries({
      queryKey: attachmentListKey({
        businessModule: attachmentType.module,
        businessType: attachmentType.type,
        businessId: target.id,
      }),
      type: 'inactive',
    })
    owner.value = target
    activeCategory.value = ATTACHMENT_ALL_CATEGORIES
    keyword.value = ''
    selectedIds.value = []
    uploadCategory.value = undefined
    pendingFiles.value = []
    showDialog()
  }

  /**
   * 关闭弹框，取消下载、缩略图和列表请求；还没开始上传的文件一并丢弃，已开始的上传在任务入口继续
   * 保留当前单据和列表缓存，让关闭动画结束前继续显示原列表
   */
  function close() {
    cancelRequests()
    hideDialog()
    pendingFiles.value = []

    const key = listKey.value

    // 等弹窗查询停用后再取消，保留表单正在使用的请求
    void nextTick(() => queryClient.cancelQueries({ queryKey: key, type: 'inactive' }))
  }

  /** 取消下载和缩略图请求，清空缩略图 */
  function cancelRequests() {
    preview.close()
    controllers.forEach(controller => controller.abort())
    controllers.clear()
    downloadingId.value = undefined
    thumbnails.value = {}
    thumbnailAttempts.clear()
  }

  /**
   * 移除已不在附件列表中的缩略图和勾选，例如刚被删除的附件
   * @param current 当前单据的附件
   */
  function releaseRemoved(current: SystemFileResult[]) {
    const ids = new Set(current.map(file => file.id))

    const removed = Object.keys(thumbnails.value).filter(id => !ids.has(id))

    if (selectedIds.value.some(id => !ids.has(id))) {
      selectedIds.value = selectedIds.value.filter(id => ids.has(id))
    }
    if (removed.length === 0)
      return
    removed.forEach(id => thumbnailAttempts.delete(id))
    thumbnails.value = Object.fromEntries(Object.entries(thumbnails.value).filter(([id]) => ids.has(id)))
  }

  /**
   * 把选中或拖入的文件加入待上传列表，已在列表中的同一文件不重复加入
   * @param selected 本次选择的文件
   */
  function addPending(selected: File[]) {
    pendingFiles.value = uniqBy([
      ...pendingFiles.value,
      ...selected.map(file => ({
        key: `${file.name}:${file.size}:${file.lastModified}`,
        file,
      })),
    ], pending => pending.key)
  }

  /**
   * 从待上传列表移除一个文件
   * @param key 列表键
   */
  function removePending(key: string) {
    pendingFiles.value = pendingFiles.value.filter(pending => pending.key !== key)
  }

  /** 清空待上传列表 */
  function clearPending() {
    pendingFiles.value = []
  }

  /** 按当前附件类型把待上传的文件加入上传队列；超过每批上限时拆成多批 */
  function startUpload() {
    const params = ownerParams.value

    const options = optionsQuery.data.value

    if (!params || !options || !canUpload.value || pendingFiles.value.length === 0)
      return
    void taskStore.upload({ ...params, businessNo: owner.value?.no }, pendingFiles.value.map(pending => pending.file), {
      category: uploadCategory.value,
      maxFiles: options.maxFiles,
    })
    pendingFiles.value = []
  }

  /** 取消当前单据进行中的全部上传 */
  function cancelUploads() {
    taskStore.cancelOwnerUploads(ownerKey.value)
  }

  /** 清除当前单据队列中已完成的文件 */
  function clearDoneUploads() {
    taskStore.clearDoneUploads(ownerKey.value)
  }

  /**
   * 勾选或取消勾选一个附件
   * @param id 文件 ID
   * @param checked 目标状态
   */
  function toggleSelect(id: string, checked: boolean) {
    selectedIds.value = checked
      ? union(selectedIds.value, [id])
      : difference(selectedIds.value, [id])
  }

  /**
   * 勾选或取消勾选当前列表中的全部附件
   * @param checked 目标状态
   */
  function toggleSelectVisible(checked: boolean) {
    const ids = visibleFiles.value.map(file => file.id)

    selectedIds.value = checked
      ? union(selectedIds.value, ids)
      : difference(selectedIds.value, ids)
  }

  /**
   * 切换列表页签
   * @param value 全部、未分类或附件类型编码
   */
  function setActiveCategory(value: string) {
    activeCategory.value = value
  }

  /**
   * 修改文件名搜索词
   * @param value 输入框内容
   */
  function setKeyword(value: string) {
    keyword.value = value
  }

  /**
   * 切换列表或网格
   * @param value 显示方式
   */
  function setViewMode(value: AttachmentViewMode) {
    viewMode.value = value
  }

  /**
   * 修改新上传文件的附件类型
   * @param value 附件类型编码，空表示不分类
   */
  function setUploadCategory(value: string | undefined) {
    uploadCategory.value = value
  }

  /** 取消全部勾选 */
  function clearSelection() {
    selectedIds.value = []
  }

  /** 打包下载已勾选的附件，超过上限时提示；提交后转到任务入口 */
  async function zipSelected() {
    const options = optionsQuery.data.value

    if (!ownerParams.value || !options || selectedFiles.value.length === 0 || zipping.value)
      return
    if (selectedFiles.value.length > options.zipMaxFiles) {
      toast.error(t('file.attachment.zipTooMany', { count: options.zipMaxFiles }))
      return
    }
    if (selectedBytes.value > options.zipMaxSizeMb * MIB) {
      toast.error(t('file.attachment.zipTooLarge', { size: options.zipMaxSizeMb }))
      return
    }
    setZipping(true)
    try {
      if (await taskStore.submitZipTask(ownerParams.value, selectedFiles.value.map(file => file.id))) {
        toast.success(t('file.attachment.zipSubmitted'))
        selectedIds.value = []
      }
    }
    finally {
      setZipping(false)
    }
  }

  /**
   * 按批请求尚未加载的图片缩略图，批次依次发送；单据切换或弹框关闭时停止
   * @param current 当前单据的附件
   */
  async function loadThumbnails(current: SystemFileResult[]) {
    // 1. 固定本次查看的单据，只请求尚未尝试加载缩略图的图片
    const params = ownerParams.value

    if (!params)
      return

    const ids = current
      .filter(file => file.fileType === FILE_TYPE.IMAGE && !thumbnailAttempts.has(file.id))
      .map(file => file.id)

    ids.forEach(id => thumbnailAttempts.add(id))

    // 2. 按接口上限分批请求，每批使用独立的取消控制器
    for (let start = 0; start < ids.length; start += BUSINESS_FILE_THUMBNAIL_BATCH_SIZE) {
      const request = new AbortController()

      controllers.add(request)
      try {
        // oxlint-disable-next-line no-await-in-loop -- 批次依次请求，避免后端同时生成大量缩略图
        const batch = await fetchBusinessFileThumbnails(
          {
            ...params,
            ids: ids.slice(start, start + BUSINESS_FILE_THUMBNAIL_BATCH_SIZE),
          },
          request.signal,
        )

        // 3. 结果仍属于当前单据时才更新，弹框关闭或切换单据后停止后续批次
        if (ownerParams.value === params && batch.length) {
          thumbnails.value = {
            ...thumbnails.value,
            ...Object.fromEntries(batch.map(item => [item.id, `data:${item.contentType};base64,${item.content}`])),
          }
        }
      }
      catch {
        // 缩略图只用于辅助展示，读取失败时显示类型图标即可
      }
      finally {
        controllers.delete(request)
      }
      if (request.signal.aborted || ownerParams.value !== params)
        return
    }
  }

  /**
   * 下载内容并稍后释放临时地址；附件和模板共用
   * @param id 正在下载的附件或模板 ID
   * @param name 下载文件名
   * @param read 读取内容的请求
   */
  async function saveDownload(id: string, name: string, read: (signal: AbortSignal) => Promise<Blob>) {
    if (downloadingId.value)
      return

    const request = new AbortController()

    controllers.add(request)
    downloadingId.value = id
    try {
      const blob = await read(request.signal)

      request.signal.throwIfAborted()

      downloadReleases.add(saveFileBlob(blob, name))
    }
    finally {
      controllers.delete(request)
      if (downloadingId.value === id)
        downloadingId.value = undefined
    }
  }

  /**
   * 下载附件原件
   * @param file 当前附件
   */
  function download(file: SystemFileResult) {
    const params = ownerParams.value

    if (params)
      void saveDownload(file.id, file.originalName, signal => fetchBusinessFileContent(file.id, params, signal))
  }

  /** 页面销毁时关闭弹框，清理列表缓存并释放下载地址 */
  function dispose() {
    close()
    queryClient.removeQueries({ queryKey: listKey.value, type: 'inactive' })
    downloadReleases.forEach(release => release())
    downloadReleases.clear()
  }

  watch([query.data, open], ([current]) => {
    if (!open.value || !current)
      return
    releaseRemoved(current)
    if (current.length)
      void loadThumbnails(current)
  })

  // 切到某个附件类型的页签时，新上传的文件默认归入该类型
  watch(activeCategory, (value) => {
    if (categoryNames.value.has(value))
      uploadCategory.value = value
  })

  onDeactivated(close)
  onScopeDispose(dispose)

  return {
    preview,
    open,
    owner,
    query,
    optionsQuery,
    files,
    categories,
    categoryNames,
    categoryTabs,
    visibleFiles,
    activeCategory,
    keyword,
    viewMode,
    selectedIds,
    selectedFiles,
    selectionSummary,
    uploadCategory,
    pendingFiles,
    pendingSize,
    uploads,
    uploadCounts,
    uploading,
    uploadRule,
    thumbnails,
    downloadingId,
    zipping,
    canUpload,
    canDelete,
    remove,
    show,
    close,
    addPending,
    removePending,
    clearPending,
    startUpload,
    cancelUploads,
    clearDoneUploads,
    retryUpload: taskStore.retryUpload,
    removeUpload: taskStore.removeUpload,
    toggleSelect,
    toggleSelectVisible,
    setActiveCategory,
    setKeyword,
    setViewMode,
    setUploadCategory,
    clearSelection,
    zipSelected,
    download,
  }
}

/** 附件弹框共用的列表、上传队列、权限状态和操作方法 */
export type BusinessAttachmentContext = ReturnType<typeof useBusinessAttachment>

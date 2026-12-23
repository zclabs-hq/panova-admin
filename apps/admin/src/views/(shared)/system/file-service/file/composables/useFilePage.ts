import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { FileSearchParams, FileShareResult, SystemFileResult } from '@panova/framework/service/api'
import { Download, Eye, Share2, Trash } from '@lucide/vue'
import { canPreviewFile, getFileTypeAppearance, useFilePreview } from '@panova/framework/components/business-file'
import { selectionColumn, useServerDataTable } from '@panova/framework/components/data-table'
import { useDeleteAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import {
  fetchFileBusinesses,
  fetchFileContent,
  fetchFileDelete,
  fetchFileOverview,
  fetchFilePage,
  fetchFileShare,
  fetchFileStorages,
} from '@panova/framework/service/api'
import { authRequestRevision } from '@panova/framework/service/auth-request-revision'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useClipboard } from '@panova/ui/composables/useClipboard'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { saveFileBlob } from '@panova/utils/file'
import { useQuery } from '@tanstack/vue-query'
import { computed, onDeactivated, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { FILE_TYPES, fileSourceCode, summarizeFileUsage } from '../shared'
import { createFileColumns } from '../table/columns'
import { useFileThumbnails } from './useFileThumbnails'

/** 分享默认时长一小时，超过存储上限时取上限 */
const DEFAULT_SHARE_SECONDS = 3600

/**
 * 文件管理页的状态和操作：列表、统计、筛选选项、预览、下载、分享和删除
 * @param tableKey 当前工作区的表格标识
 */
export function useFilePage(tableKey: string) {
  const { t } = useI18n()

  /** 分享链接复制，异步剪贴板不可用时回退到选区复制 */
  const { copy } = useClipboard()

  /** 用于控制操作按钮显隐的权限 */
  const auth = useAuthStore()

  /** 列表或缩略图视图，两种视图共用同一份查询 */
  const view = ref<'list' | 'grid'>('list')

  /** 来源编码的显示名称字典 */
  const sourceDict = useDict(DICT_TYPE.FILE_BUSINESS_SOURCE)

  /** 文件分类字典 */
  const typeDict = useDict(DICT_TYPE.FILE_TYPE)

  /**
   * 文件来源的显示名称：优先用字典，未配置时显示编码，没有业务模块的显示为独立文件
   * @param file 文件
   */
  function sourceLabel(file: SystemFileResult): string {
    const code = fileSourceCode(file)

    return code
      ? sourceDict.label(code, code)
      : t('file.independent')
  }

  /** 未删除的存储配置及分享时长上限，包含已停用的配置 */
  const storages = useQuery({
    queryKey: computed(() => [tableKey, 'storages']),
    queryFn: ({ signal }) => fetchFileStorages(signal),
  })

  /**
   * 存储实例的显示名称：使用存储配置中的名称，配置已删除的显示编码
   * @param code 存储实例编码
   */
  function storageLabel(code: string): string {
    return storages.data.value?.find(storage => storage.code === code)?.name ?? code
  }

  /** 选择列加文件信息列 */
  const columns = computed(() => [
    selectionColumn<SystemFileResult>(),
    ...createFileColumns(t, { typeLabel: typeDict.label, sourceLabel, storageLabel }),
  ])

  /** 两种视图共用的服务端表格 */
  const table = useServerDataTable<SystemFileResult, FileSearchParams>({
    tableKey,
    queryKey: () => [tableKey],
    columns,
    fetchPage: fetchFilePage,
    defaultSearchParams: () => ({
      keyword: '',
      fileType: '',
      businessSource: '',
      storageCode: '',
    }),
    sortingMode: 'off',
  })

  /** 按分类和存储的统计，切换身份时随列表一起失效 */
  const overview = useQuery({
    queryKey: computed(() => [tableKey, 'overview']),
    queryFn: ({ signal }) => fetchFileOverview(signal),
  })

  /** 当前可见文件中出现过的来源编码 */
  const businesses = useQuery({
    queryKey: computed(() => [tableKey, 'businesses']),
    queryFn: ({ signal }) => fetchFileBusinesses(signal),
  })

  /** 统计、存储和来源选项是否正在刷新 */
  const overviewLoading = computed(() => overview.isFetching.value || storages.isFetching.value
    || businesses.isFetching.value)

  /** 页面共用的缩略图队列与缓存 */
  const thumbnails = useFileThumbnails()

  /** 图片预览 */
  const preview = useFilePreview()

  /** 分享抽屉是否打开 */
  const { state: shareOpen, setTrue: showShare, setFalse: hideShare } = useBoolean()

  /** 是否正在生成分享链接 */
  const { state: sharing, setTrue: startShare, setFalse: stopShare } = useBoolean()

  /** 是否正在下载原件 */
  const { state: downloading, setTrue: startDownload, setFalse: stopDownload } = useBoolean()

  /** 要分享的文件 */
  const shareFile = shallowRef<SystemFileResult | null>(null)

  /** 本次生成的分享链接，只保存在内存中 */
  const shareResult = shallowRef<FileShareResult | null>(null)

  /** 生成链接的请求，关闭分享抽屉时取消 */
  let shareRequest: AbortController | null = null

  /** 分享时长，单位为秒 */
  const duration = ref(DEFAULT_SHARE_SECONDS)

  /** 未完成的请求，离开页面时统一取消 */
  const controllers = new Set<AbortController>()

  /** 尚未释放的下载地址的释放方法，离开页面时统一释放 */
  const downloadReleases = new Set<() => void>()

  /** 当前分享文件所在存储允许的最长分享秒数，不支持分享时为 0 */
  const shareLimit = computed(() => storages.data.value
    ?.find(storage => storage.code === shareFile.value?.storageCode)
    ?.maxShareSeconds ?? 0)

  /** 当前可见的全部有效文件的合计，不受分页和筛选影响 */
  const usage = computed(() => summarizeFileUsage(overview.data.value ?? []))

  /** 各文件分类的数量、大小和占比，同类文件跨存储合并 */
  const typeUsage = computed(() => FILE_TYPES.map((value) => {
    const summary = summarizeFileUsage((overview.data.value ?? []).filter(group => group.fileType === value))

    return {
      value,
      label: typeDict.label(value),
      colorClass: getFileTypeAppearance(value).solidClass,
      ...summary,
      ratio: usage.value.sizeBytes > 0
        ? summary.sizeBytes / usage.value.sizeBytes
        : 0,
    }
  }))

  /** 分类筛选项，第一项为全部 */
  const typeOptions = computed(() => [
    {
      value: '',
      label: t('common.all'),
      ...usage.value,
    },
    ...typeUsage.value,
  ])

  /** 来源筛选项，显示字典名称，提交来源编码 */
  const sourceOptions = computed(() => (businesses.data.value ?? []).map(code => ({
    value: code,
    label: sourceDict.label(code, code),
  })))

  /** 存储筛选项，附带数量和大小；配置已移除但仍有文件的存储也会列出 */
  const storageOptions = computed(() => {
    const configurations = new Map((storages.data.value ?? []).map(storage => [storage.code, storage]))

    const codes = new Set([
      ...configurations.keys(),
      ...(overview.data.value ?? []).map(group => group.storageCode),
    ])

    return [
      {
        value: '',
        label: t('common.all'),
        provider: '',
        ...usage.value,
      },
      ...Array.from(codes, value => ({
        value,
        label: storageLabel(value),
        provider: configurations.get(value)?.provider ?? '',
        ...summarizeFileUsage((overview.data.value ?? []).filter(group => group.storageCode === value)),
      })),
    ]
  })

  /** 刷新统计、存储和来源选项 */
  async function refreshOverview() {
    await Promise.all([
      overview.refetch(),
      storages.refetch(),
      businesses.refetch(),
    ])
  }

  /** 刷新列表以及统计、存储和来源选项 */
  async function refresh() {
    await Promise.all([
      table.refresh(),
      refreshOverview(),
    ])
  }

  /** 单条和批量删除的确认流程 */
  const remove = useDeleteAction<SystemFileResult>({
    api: fetchFileDelete,
    selectedIds: () => table.selectedIds.value,
    message: row => t('file.deleteOne', { name: row?.originalName ?? '' }),
    selectedMessage: count => t('file.deleteMany', { count }),
    onSuccess: async () => {
      table.clearRowSelection()
      thumbnails.clear()
      preview.close()
      await refresh()
    },
  })

  /**
   * 是否显示分享按钮：需要分享权限，且文件所在存储支持分享
   * @param row 文件
   */
  function canShare(row: SystemFileResult) {
    return auth.hasPerm('sys:file:share')
      && (storages.data.value?.some(storage => storage.code === row.storageCode && storage.supportsSharing) ?? false)
  }

  /**
   * 打开分享抽屉；已生成的旧链接不受影响
   * @param row 要分享的文件
   */
  function handleOpenShareSheet(row: SystemFileResult) {
    shareFile.value = row
    shareResult.value = null
    duration.value = Math.min(
      DEFAULT_SHARE_SECONDS,
      storages.data.value?.find(storage => storage.code === row.storageCode)?.maxShareSeconds ?? DEFAULT_SHARE_SECONDS,
    )
    showShare()
  }

  /** 关闭分享抽屉 */
  function handleCloseShareSheet() {
    hideShare()
  }

  /** 生成链接并复制到剪贴板；复制失败时链接仍显示在抽屉中，可手动复制 */
  async function handleSubmitShare() {
    if (!shareFile.value || sharing.value || duration.value < 1 || duration.value > shareLimit.value)
      return

    // 1. 登记可取消的请求，关闭分享抽屉时可终止本次生成
    const request = new AbortController()

    controllers.add(request)
    shareRequest = request
    startShare()
    try {
      // 2. 生成成功且未取消时才显示链接
      const result = await fetchFileShare(shareFile.value.id, duration.value, request.signal)

      request.signal.throwIfAborted()
      shareResult.value = result

      // 3. 自动复制失败时保留已生成的链接，交给用户手动复制
      if (await copy(result.url, { silent: true }))
        toast.success(t('file.copied'))
      else
        toast.info(t('file.copyManually'))
    }
    finally {
      controllers.delete(request)
      stopShare()
      if (shareRequest === request)
        shareRequest = null
    }
  }

  /**
   * 下载原件，下载地址在一段时间后释放
   * @param row 要下载的文件
   */
  async function download(row: SystemFileResult) {
    if (downloading.value)
      return

    const request = new AbortController()

    controllers.add(request)
    startDownload()
    try {
      const blob = await fetchFileContent(row.id, request.signal)

      request.signal.throwIfAborted()

      downloadReleases.add(saveFileBlob(blob, row.originalName))
    }
    finally {
      controllers.delete(request)
      stopDownload()
    }
  }

  /** 行操作，列表和缩略图视图共用 */
  const rowActions = computed<DataTableRowAction<SystemFileResult>[]>(() => [
    {
      key: 'preview',
      tip: t('file.preview'),
      icon: Eye,
      // 预览读取文件原件，与下载使用同一权限
      hidden: (row: SystemFileResult) => !canPreviewFile(row) || !auth.hasPerm('sys:file:download'),
      onClick: preview.show,
    },
    {
      key: 'download',
      tip: t('file.download'),
      icon: Download,
      hidden: () => !auth.hasPerm('sys:file:download'),
      onClick: download,
    },
    {
      key: 'share',
      label: t('file.share'),
      tip: t('file.share'),
      icon: Share2,
      // 存储不支持外链分享时不显示
      hidden: (row: SystemFileResult) => !canShare(row),
      onClick: handleOpenShareSheet,
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !auth.hasPerm('sys:file:delete'),
      onClick: remove.handleOpenDialog,
    },
  ])

  /** 离开页面或切换身份时取消请求、释放下载地址并关闭分享抽屉 */
  function dispose() {
    controllers.forEach(request => request.abort())
    controllers.clear()
    downloadReleases.forEach(release => release())
    downloadReleases.clear()
    shareResult.value = null
    hideShare()
  }

  watch(shareOpen, (open) => {
    if (!open) {
      shareRequest?.abort()
      shareResult.value = null
    }
  })
  watch(authRequestRevision, dispose)
  onDeactivated(dispose)
  onScopeDispose(dispose)
  return {
    table,
    view,
    overview,
    overviewLoading,
    refreshOverview,
    usage,
    typeUsage,
    thumbnails,
    preview,
    refresh,
    remove,
    rowActions,
    download,
    downloading,
    typeOptions,
    sourceOptions,
    sourceLabel,
    storageOptions,
    storageLabel,
    shareOpen,
    handleCloseShareSheet,
    sharing,
    shareFile,
    shareResult,
    duration,
    shareLimit,
    handleSubmitShare,
    canShare,
  }
}

export type FilePageState = ReturnType<typeof useFilePage>

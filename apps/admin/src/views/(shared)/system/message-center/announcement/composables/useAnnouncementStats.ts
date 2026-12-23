import type { TABLE_KEY } from '@panova/framework/constants'
import type { AnnouncementReaderResult, AnnouncementResult, AnnouncementStatsParams, AnnouncementStatsResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UseQueryReturnType } from '@tanstack/vue-query'
import { useDataTable } from '@panova/framework/components/data-table'
import { DEFAULT_PAGINATION } from '@panova/framework/constants'
import { ANNOUNCEMENT_READ_REQUIREMENT, MESSAGE_CHANNEL } from '@panova/framework/enums'
import { fetchAnnouncementRemind, fetchAnnouncementStats, fetchAnnouncementStatsExport } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { generateUuid } from '@panova/utils/crypto'
import { saveFileBlob } from '@panova/utils/file'
import { isPresent } from '@panova/utils/value'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createAnnouncementReaderColumns } from '../table/reader-columns'

/** 人员阅读状态筛选 */
type ReaderState = '' | 'unread' | 'read' | 'noReceipt' | 'receipt' | 'overdue'

/** 阅读状态筛选对应的接口条件 */
type ReaderStateParams = Pick<AnnouncementStatsParams, 'read' | 'receipt' | 'overdue'>

/** 每种阅读状态筛选提交的条件，“全部”不加条件 */
const READER_STATE_PARAMS: Record<ReaderState, ReaderStateParams> = {
  '': {},
  'unread': { read: false },
  'read': { read: true },
  'noReceipt': { receipt: false },
  'receipt': { receipt: true },
  'overdue': { overdue: true },
}

/** 当前应读或历史人员 */
type ReaderScope = '' | 'current' | 'history'

/** 已提交的名单条件，避免输入过程中反复请求 */
interface ReaderSearch {
  keyword: string
  state: ReaderState
  scope: ReaderScope
}

/**
 * 阅读情况：一个请求返回全体汇总、当前页名单与可用提醒渠道
 * 关键字按回车或清除后查询，下拉筛选变更后立即查询；导出和提醒不受当前名单筛选影响
 * @param tableKey 人员名单的列布局标识，由两端入口传入
 * @returns 弹窗、分页表格、筛选和操作
 */
export function useAnnouncementStats(tableKey: TABLE_KEY) {
  const { t } = useI18n()

  /** 弹窗开关 */
  const { state: open, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

  /** 导出或提醒中 */
  const { state: busy, setTrue: startBusy, setFalse: stopBusy } = useBoolean()

  /** 查看的公告 */
  const announcement = shallowRef<Nullable<AnnouncementResult>>(null)

  /** 是否展示回执列和回执筛选 */
  const needsReceipt = computed(() => announcement.value?.readRequirement === ANNOUNCEMENT_READ_REQUIREMENT.RECEIPT)

  /** 搜索输入 */
  const keyword = ref('')

  /** 阅读状态筛选 */
  const state = ref<ReaderState>('')

  /** 人员范围筛选 */
  const scope = ref<ReaderScope>('')

  /** 已提交的完整筛选条件 */
  const applied = shallowRef<ReaderSearch>({ keyword: '', state: '', scope: '' })

  /** 查询实例晚于表格创建，分页和汇总共用同一份响应 */
  const query = shallowRef<Nullable<UseQueryReturnType<AnnouncementStatsResult, Error>>>(null)

  /** 完整统计响应；切换公告时不沿用上一条的汇总 */
  const stats = computed(() => query.value?.data.value ?? null)

  /** 名单沿用通用表格；分页由组合统计接口处理 */
  const table = useDataTable<AnnouncementReaderResult>({
    tableKey,
    data: computed(() => stats.value?.readers.data ?? []),
    rowCount: computed(() => stats.value?.readers.total ?? 0),
    columns: computed(() => createAnnouncementReaderColumns(t, needsReceipt.value)),
    rowId: row => row.userId,
    showIndex: false,
    enableRowSelection: false,
    enableMultiRowSelection: false,
    enableSorting: false,
    enableColumnFilters: false,
    enableGlobalFilter: false,
    paginationMode: 'server',
    initialPagination: { pageIndex: 0, pageSize: DEFAULT_PAGINATION.PAGE_SIZE },
    enabled: open,
  })

  /** 分页与筛选转换为接口参数，空项不提交 */
  const params = computed<AnnouncementStatsParams>(() => ({
    // 表格的 pageIndex 从 0 开始，后端的 pageNo 从 1 开始，请求时加 1
    pageNo: table.pagination.value.pageIndex + 1,
    pageSize: table.pagination.value.pageSize,
    keyword: applied.value.keyword ? applied.value.keyword : undefined,
    current: applied.value.scope === ''
      ? undefined
      : applied.value.scope === 'current',
    ...READER_STATE_PARAMS[applied.value.state],
  }))

  query.value = useQuery<AnnouncementStatsResult>({
    queryKey: computed(() => [
      'announcement-stats',
      announcement.value?.id,
      params.value,
    ]),
    queryFn: ({ signal }) => fetchAnnouncementStats(announcement.value?.id ?? '', params.value, { signal }),
    // 搜索和翻页时保留当前内容；切换公告后立即清空
    placeholderData: (previous, previousQuery) => {
      if (!open.value || previousQuery?.queryKey[1] !== announcement.value?.id) {
        return undefined
      }
      return previous
    },
    enabled: computed(() => open.value && announcement.value != null),
    staleTime: 0,
    refetchOnWindowFocus: false,
  })

  /** 请求中的加载状态 */
  const loading = computed(() => query.value?.isFetching.value ?? false)

  /** 请求错误，避免失败后一直显示加载中 */
  const error = computed(() => query.value?.error.value ?? null)

  /** 提醒渠道 */
  const remindChannels = ref<MESSAGE_CHANNEL[]>([MESSAGE_CHANNEL.IN_APP])

  /** 当前可用的提醒渠道已随统计返回 */
  const availableRemindChannels = computed(() => stats.value?.remindChannels ?? [])

  /** 本次提醒标识，防止重复点击发送 */
  const requestId = ref(generateUuid())

  /** 状态选项按公告的阅读要求提供 */
  const stateOptions = computed<SelectOption<ReaderState>[]>(() => {
    const options: SelectOption<ReaderState>[] = [
      {
        value: 'unread',
        label: t('page.system.announcement.stats.unread'),
      },
      {
        value: 'read',
        label: t('page.system.announcement.stats.read'),
      },
    ]

    if (needsReceipt.value) {
      options.push(
        {
          value: 'noReceipt',
          label: t('page.system.announcement.stats.noReceipt'),
        },
        {
          value: 'receipt',
          label: t('page.system.announcement.stats.receipt'),
        },
        {
          value: 'overdue',
          label: t('page.system.announcement.stats.overdue'),
        },
      )
    }
    return options
  })

  /** 范围筛选始终明确区分当前应读与历史人员 */
  const scopeOptions = computed<SelectOption<ReaderScope>[]>(() => [
    {
      value: 'current',
      label: t('page.system.announcement.stats.current'),
    },
    {
      value: 'history',
      label: t('page.system.announcement.stats.history'),
    },
  ])

  // 人员变化可能使当前页超界，以服务端返回的有效页码和大小为准
  watch([
    stats,
    () => query.value?.isPlaceholderData.value,
  ], ([value, placeholder]) => {
    if (!open.value || !value || placeholder) {
      return
    }
    // 以后端实际返回的页码和每页条数回写表格分页；响应的 pageNo 从 1 开始，减 1 得到 pageIndex
    if (value.readers.pageNo >= 1 && value.readers.pageSize >= 1
      && (table.pagination.value.pageIndex !== value.readers.pageNo - 1 || table.pagination.value.pageSize !== value.readers.pageSize)) {
      table.setPagination({ pageIndex: value.readers.pageNo - 1, pageSize: value.readers.pageSize })
    }
    remindChannels.value = remindChannels.value.filter(channel => availableRemindChannels.value.includes(channel))
  })

  /** 提交整组条件并回到第一页；条件未变时重新查询，替代单独的刷新按钮 */
  function handleSearch() {
    const next: ReaderSearch = {
      keyword: keyword.value.trim(),
      state: state.value,
      scope: scope.value,
    }

    // 同一查询键不会自动重发，重复搜索时主动请求一次
    const unchanged = table.pagination.value.pageIndex === 0
      && next.keyword === applied.value.keyword && next.state === applied.value.state && next.scope === applied.value.scope

    table.updatePagination({ pageIndex: 0 })
    applied.value = next
    if (unchanged && open.value && !loading.value) {
      void refresh()
    }
  }

  /** 清空筛选，查询全部人员 */
  function handleReset() {
    keyword.value = ''
    state.value = ''
    scope.value = ''
    handleSearch()
  }

  /**
   * 写回阅读状态并查询，不在选项中的值按不限处理
   * @param value 下拉框选项
   */
  function setState(value: unknown) {
    state.value = stateOptions.value.find(option => option.value === value)?.value ?? ''
    handleSearch()
  }

  /**
   * 写回人员范围并查询，不在选项中的值按不限处理
   * @param value 下拉框选项
   */
  function setScope(value: unknown) {
    scope.value = scopeOptions.value.find(option => option.value === value)?.value ?? ''
    handleSearch()
  }

  /**
   * 更新搜索关键字，不立即请求
   * @param value 姓名或账号
   */
  function setKeyword(value: string) {
    keyword.value = value
  }

  /**
   * 打开公告阅读情况，清除上次搜索和分页
   * @param row 公告
   */
  function handleOpenDialog(row: AnnouncementResult) {
    announcement.value = row
    handleReset()
    table.resetPagination()
    remindChannels.value = [MESSAGE_CHANNEL.IN_APP]
    requestId.value = generateUuid()
    showDialog()
  }

  /** 刷新当前条件下的统计和名单 */
  async function refresh() {
    await query.value?.refetch()
  }

  /** 导出全体人员，不受当前搜索和分页影响 */
  async function handleExport() {
    const row = announcement.value

    if (!row) {
      return
    }
    startBusy()
    try {
      const prefix = isPresent(row.announcementNo)
        ? row.announcementNo
        : row.id

      saveFileBlob(await fetchAnnouncementStatsExport(row.id), `${prefix}-readers.csv`)
    }
    finally {
      stopBusy()
    }
  }

  /** 提醒全体当前仍未读或未回执的人员，不受名单筛选影响 */
  async function handleRemind() {
    const row = announcement.value

    if (!row || remindChannels.value.length === 0) {
      return
    }
    startBusy()
    try {
      const count = await fetchAnnouncementRemind(row.id, { channels: remindChannels.value, requestId: requestId.value })

      toast.success(t('page.system.announcement.stats.reminded', { count }))
      requestId.value = generateUuid()
      await refresh()
    }
    finally {
      stopBusy()
    }
  }

  /**
   * 写回提醒渠道的勾选，发送提醒时按它投递
   * @param channels 已选渠道
   */
  function setRemindChannels(channels: MESSAGE_CHANNEL[]) {
    remindChannels.value = channels
  }

  return {
    open,
    handleCloseDialog: hideDialog,
    busy,
    announcement,
    stats,
    loading,
    error,
    table,
    needsReceipt,
    keyword,
    state,
    scope,
    stateOptions,
    scopeOptions,
    setKeyword,
    setState,
    setScope,
    handleSearch,
    handleReset,
    remindChannels,
    setRemindChannels,
    availableRemindChannels,
    handleOpenDialog,
    handleExport,
    handleRemind,
  }
}

export type UseAnnouncementStatsReturn = ReturnType<typeof useAnnouncementStats>

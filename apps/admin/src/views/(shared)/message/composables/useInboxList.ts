import type { MessageAttachmentResult } from '@panova/framework/service/api'
import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { MaybeRefOrGetter } from 'vue'
import { useQueryPagination } from '@panova/framework/composables/useQueryPagination'
import { SEARCH_DEBOUNCE_MS } from '@panova/framework/constants'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { saveFileBlob } from '@panova/utils/file'
import { toOptionalText } from '@panova/utils/value'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { refDebounced } from '@vueuse/core'
import { computed, ref, toValue } from 'vue'

/** 收件箱列表的查询参数 */
export interface InboxListParams {
  pageNo: number
  pageSize: number
  /** 标题关键字，空白时不筛选 */
  title?: string
  /** 只看未读 */
  unread?: boolean
}

/** 收件箱列表的配置 */
interface InboxListOptions<T> {
  /** 缓存键，收件箱变化时其中的版本号随之变化，列表重新查询 */
  queryKey: MaybeRefOrGetter<unknown[]>
  /** 分页查询 */
  fetch: (params: InboxListParams, context: FetchRequestContext) => Promise<PageResult<T>>
  /** 列表是否在显示 */
  enabled: () => boolean
}

/**
 * 下载收件箱中仍可访问的附件；附件始终跟随所属的消息或公告读取，不能只凭文件 ID 下载
 *
 * @param ownerId 当前打开的消息或公告 ID，没有打开时不下载
 * @param attachment 附件
 * @param load 按所属 ID 和文件 ID 读取原件
 */
export async function downloadInboxAttachment(
  ownerId: string | undefined,
  attachment: MessageAttachmentResult,
  load: (ownerId: string, fileId: string) => Promise<Blob>,
) {
  if (!ownerId || !attachment.available) {
    return
  }
  saveFileBlob(await load(ownerId, attachment.id), attachment.name ?? attachment.id)
}

/**
 * 站内信和公告列表共用的状态：标题搜索（停止输入后才查询）、只看未读和分页，换条件后回到第一页
 *
 * @param options 缓存键、查询方法和启用条件
 * @returns 筛选、分页和列表数据
 */
export function useInboxList<T extends { id: string, readAt?: string }>(options: InboxListOptions<T>) {
  /** 输入中的标题关键字 */
  const keyword = ref('')

  /** 停止输入后才用于查询的关键字 */
  const searchTitle = refDebounced(keyword, SEARCH_DEBOUNCE_MS)

  /** 只看未读 */
  const { state: unreadOnly, setValue: setUnreadOnly } = useBoolean()

  /** 页码，换关键字或筛选后回到第一页 */
  const paging = useQueryPagination([searchTitle, unreadOnly])

  /** 分页查询 */
  const query = useQuery({
    queryKey: computed(() => [
      ...toValue(options.queryKey),
      searchTitle.value,
      unreadOnly.value,
      paging.pageNo.value,
      paging.pageSize.value,
    ]),
    queryFn: ({ signal }) => options.fetch({
      pageNo: paging.pageNo.value,
      pageSize: paging.pageSize.value,
      title: toOptionalText(searchTitle.value),
      unread: unreadOnly.value ? true : undefined,
    }, { signal }),
    enabled: computed(() => options.enabled()),
    placeholderData: keepPreviousData,
    staleTime: 0,
  })

  /** 当前页的数据 */
  const rows = computed<T[]>(() => query.data.value?.data ?? [])

  /**
   * 当前页里的某一行是否未读；不在当前页时（例如从铃铛打开）按未读处理
   *
   * @param id 行 ID
   * @returns 未读或不在当前页时为 true
   */
  function isUnread(id: string) {
    return rows.value.find(row => row.id === id)?.readAt == null
  }

  return {
    keyword,
    setKeyword: (value: string) => { keyword.value = value },
    unreadOnly,
    setUnreadOnly,
    rows,
    loading: computed(() => query.isPending.value || query.isFetching.value),
    pageState: paging.stateOf(query.data),
    isUnread,
    handlePageChange: paging.handlePageChange,
    handlePageSizeChange: paging.handlePageSizeChange,
  }
}

import type { FetchRequestContext } from '@panova/framework/service/types'
import { t } from '@panova/framework/locales'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, onDeactivated, onUnmounted, ref } from 'vue'

/**
 * 管理只读详情的打开和清理；未提供详情接口时直接使用列表记录
 * @param options 详情所属表格、读取函数和弹层生命周期回调
 * @param options.tableKey 详情查询的表格身份，用于隔离查询缓存
 * @param options.fetchDetail 按日志 ID 加载详情的请求函数
 * @param options.onDispose 弹层释放或身份切换时清理关联状态
 * @param options.onShow 打开详情时同步外部状态的回调
 */
export function useLogDetailSheet<TRow extends {
  /** 用于定位记录的日志 ID */
  id: string
}, TDetail>(options: {
  /** 所属列表的表格标识，详情缓存挂在其下 */
  tableKey: string
  /** 按日志 ID 读取详情，可接收请求取消信号 */
  fetchDetail?: (id: string, context?: FetchRequestContext) => Promise<TDetail>
  /** 退出查看时清理调用方附加状态 */
  onDispose?: () => void
  /** 打开记录前重置调用方的展示状态 */
  onShow?: () => void
}) {
  /** 详情抽屉的开关状态及打开、关闭方法 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 当前选中并展示的日志记录 */
  const row = ref<TRow | null>(null)

  /** 聚合行可能只有记录 ID；详情请求仍由这一个标识驱动 */
  const id = ref('')

  /** 用于取消请求和清除日志缓存的查询客户端 */
  const queryClient = useQueryClient()

  /** 由表格标识和日志 ID 组成的详情缓存键 */
  const detailKey = computed<readonly unknown[]>(() => [
    options.tableKey,
    'detail',
    id.value,
  ])

  /** 当前记录的请求状态与查询结果 */
  const query = useQuery({
    queryKey: detailKey,
    /**
     * 按当前日志 ID 加载内容，并传递请求取消信号
     * @param root0 TanStack Query 提供的查询上下文
     * @param root0.signal 查询失效或关闭时用于取消请求的信号
     */
    queryFn: ({ signal }) => {
      const currentId = id.value

      if (!currentId || !options.fetchDetail) {
        throw new Error(t('page.log.detailIdMissing'))
      }
      return options.fetchDetail(currentId, { signal })
    },
    enabled: computed(() => open.value && !!id.value && !!options.fetchDetail),
  })

  /**
   * 取消仍在进行的请求并移除缓存，避免关闭后保留详情内容
   * @param prefix 需要清理的查询键前缀
   */
  function dropQueries(prefix: readonly unknown[]) {
    void queryClient.cancelQueries({ queryKey: prefix })
    queryClient.removeQueries({ queryKey: prefix })
  }

  /** 退出查看时同时清理选中记录、详情缓存和调用方提供的附加查询 */
  function dispose() {
    hideSheet()
    row.value = null
    id.value = ''
    dropQueries([options.tableKey, 'detail'])
    options.onDispose?.()
  }

  /**
   * 重置附加展示状态，再选中记录并打开详情
   * @param next 详情弹层目标打开状态
   */
  function handleOpenSheet(next: TRow) {
    options.onShow?.()
    row.value = next
    id.value = next.id
    showSheet()
  }

  /**
   * 聚合列表仅有记录 ID 时直接打开抽屉，等详情返回后展示字段
   * @param nextId 需要展示详情的日志 UUIDv7
   */
  function handleOpenByIdSheet(nextId: string) {
    if (!nextId || !options.fetchDetail)
      return
    options.onShow?.()
    row.value = null
    id.value = nextId
    showSheet()
  }

  /** 关闭详情并清除当前记录及相关查询 */
  function handleCloseSheet() {
    dispose()
  }

  // 缓存页面离开时也要释放详情，不能只等组件卸载
  onDeactivated(() => {
    dispose()
  })
  onUnmounted(() => {
    dispose()
  })

  return {
    open,
    id,
    row,
    query,
    handleOpenSheet,
    handleOpenByIdSheet,
    handleCloseSheet,
    /** 只重试当前概要查询，不预加载正文或堆栈 */
    refetch: () => query.refetch(),
  }
}

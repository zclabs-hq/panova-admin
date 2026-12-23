import type { FetchRequestContext } from '@panova/framework/service/types'
import type { ComputedRef } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, onDeactivated, onUnmounted, watch } from 'vue'

/**
 * 正文和堆栈使用独立缓存，切换记录或离开页面时取消旧请求并清除旧内容
 * @param options 敏感详情的缓存身份、启用条件与请求能力
 * @param options.tableKey 日志所属表格身份
 * @param options.suffix 敏感内容类型的查询键后缀
 * @param options.id 当前详情日志 ID
 * @param options.enabled 权限满足且页签需要内容时才启用查询
 * @param options.fetchDetail 读取正文或堆栈等敏感字段的请求函数
 */
export function useLogSensitiveQuery<TDetail>(options: {
  /** 所属列表的表格标识，敏感内容缓存挂在其下 */
  tableKey: string
  /** 区分正文、堆栈等附加查询的缓存键后缀 */
  suffix: string
  /** 当前敏感内容查询对应的日志 ID */
  id: ComputedRef<string>
  /** 是否允许发起当前查询 */
  enabled: ComputedRef<boolean>
  /** 按日志 ID 读取详情，可接收请求取消信号 */
  fetchDetail: (id: string, context?: FetchRequestContext) => Promise<TDetail>
}) {
  /** 用于取消请求和清除日志缓存的查询客户端 */
  const queryClient = useQueryClient()

  /** 由表格标识、内容类型和日志 ID 组成的缓存键 */
  const queryKey = computed<readonly unknown[]>(() => [
    options.tableKey,
    options.suffix,
    options.id.value,
  ])

  /** 当前记录的请求状态与查询结果 */
  const query = useQuery({
    queryKey,
    /**
     * 按当前日志 ID 加载内容，并传递请求取消信号
     * @param root0 TanStack Query 提供的查询上下文
     * @param root0.signal 当前查询取消信号
     */
    queryFn: ({ signal }) => options.fetchDetail(options.id.value, { signal }),
    enabled: computed(() => options.enabled.value && options.id.value.length > 0),
  })

  /**
   * 取消并清除指定记录的敏感内容查询
   * @param prefix 需要清理的敏感查询键前缀
   */
  function clear(prefix: readonly unknown[] = queryKey.value) {
    void queryClient.cancelQueries({ queryKey: prefix })
    queryClient.removeQueries({ queryKey: prefix })
  }

  // 切换记录时清理旧查询，避免沿用上一条记录的正文或堆栈
  watch(
    queryKey,
    (_next, previous) => {
      if (previous) {
        clear(previous)
      }
    },
  )

  onDeactivated(() => {
    clear()
  })
  onUnmounted(() => {
    clear()
  })

  return {
    query,
    queryKey,
    clear,
    /** 只重试当前正文或堆栈查询 */
    refetch: () => query.refetch(),
  }
}

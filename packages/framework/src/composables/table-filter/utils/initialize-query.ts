import type { TableInitializeResult } from '@panova/framework/service/api'
import type { TableLayoutScope } from '@panova/framework/stores/table-layout'
import type { MaybeRefOrGetter } from 'vue'
import { fetchTableInitialize } from '@panova/framework/service/api'
import { queryClient } from '@panova/framework/service/query-client'
import { useAuthStore } from '@panova/framework/stores/auth'
import { TABLE_INITIALIZE_QUERY_PREFIX, useTableLayoutStore } from '@panova/framework/stores/table-layout'
import { hashKey, useQuery } from '@tanstack/vue-query'
import { CanceledError } from 'axios'
import { computed, nextTick, toValue } from 'vue'
import { useI18n } from 'vue-i18n'

/** 统一表格初始化选项 */
export interface UseTableInitializeOptions {
  /** 弹窗、页签或手动查询首次启用时才加载 */
  enabled?: MaybeRefOrGetter<boolean>
  /** 声明本表使用字段权限，首次响应到达前也能及时取消过时的读取 */
  fieldPermissions?: boolean
}

/**
 * 同一身份、表格和语言共用一个查询，重试和保存后刷新也由该查询负责
 * @param tableKey 表格稳定标识
 * @param options 启用条件
 */
export function useTableInitialize(
  tableKey: string,
  options: UseTableInitializeOptions = {},
) {
  const authStore = useAuthStore()

  const layoutStore = useTableLayoutStore()

  const { locale } = useI18n()

  /** 同一布局可跨语言复用，不可跨登录会话、工作区或租户复用 */
  const scope = computed<TableLayoutScope | null>(() => {
    const userId = authStore.userProfile?.id

    const workspaceType = authStore.contextType

    if (!authStore.isInitialized || !userId || !workspaceType) {
      return null
    }
    return {
      tableKey,
      generation: layoutStore.syncGeneration,
      userId,
      workspaceType: String(workspaceType),
      tenantId: authStore.workspace?.tenant?.id ?? null,
    }
  })

  const scopeKey = computed(() => hashKey([scope.value]))

  const queryKey = computed(() => [TABLE_INITIALIZE_QUERY_PREFIX, scope.value, locale.value])

  const enabled = computed(() => scope.value != null && toValue(options.enabled) !== false)

  const meta = options.fieldPermissions
    ? { fieldPermissionTableKey: tableKey }
    : undefined

  const query = useQuery<TableInitializeResult>({
    queryKey,
    enabled,
    meta,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
    queryFn: async ({ signal, queryKey: key }) => {
      const current = scope.value

      if (current == null || hashKey(key) !== hashKey(queryKey.value)) {
        throw new CanceledError()
      }

      const conflict = layoutStore.getDraft(current)?.conflicted

      const fresh = await fetchTableInitialize(tableKey, { signal })

      if (signal.aborted || hashKey(key) !== hashKey(queryKey.value)) {
        throw new CanceledError()
      }
      if (conflict) {
        layoutStore.discardConflict(current)
      }

      return fresh
    },
  })

  /** 用户刷新时允许重新获取冲突布局 */
  function hasLayoutConflict() {
    return scope.value != null && layoutStore.getDraft(scope.value)?.conflicted === true
  }

  return {
    ...query,
    tableKey,
    scope,
    scopeKey,
    queryKey,
    meta,
    hasLayoutConflict,
  }
}

/** 统一表格初始化查询返回值 */
export type UseTableInitializeReturn = ReturnType<typeof useTableInitialize>

/**
 * 只清除受字段权限影响的查询，包括在途的初始化、分页和业务摘要
 * 取消旧请求后由 TanStack Query 重取活跃表格，未打开的表格留到下次使用
 */
export async function invalidateTableInitializations() {
  const initializing = queryClient.resetQueries({
    queryKey: [TABLE_INITIALIZE_QUERY_PREFIX],
    predicate: query => query.meta?.fieldPermissionTableKey != null,
  })

  // 先让依赖筛选配置的分页暂停，避免带旧筛选条件重查；手写筛选仍可并行加载
  await nextTick()
  await Promise.all([
    initializing,
    queryClient.resetQueries({
      predicate: query => query.meta?.fieldPermissionTableKey != null && query.queryKey[0] !== TABLE_INITIALIZE_QUERY_PREFIX,
    }),
  ])
}

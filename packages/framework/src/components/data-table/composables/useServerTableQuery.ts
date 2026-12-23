import type { PaginationState } from '@tanstack/vue-table'
import type { Ref } from 'vue'
import type {
  ServerTableApiParams,
  ServerTableFetchContext,
  UseServerTableQueryOptions,
  UseServerTableQueryReturn,
} from '../types'
import { useQuery } from '@tanstack/vue-query'
import { computed, nextTick, shallowRef, toValue, watch } from 'vue'
import { toConvergedPagination } from '../utils/server-pagination'
import {
  createServerTableIdentitySignature,
  createServerTableQueryKey,
  shouldKeepServerTablePlaceholder,
} from '../utils/server-query-key'
import { createServerTableRequestParams } from '../utils/server-request'

/**
 * 复制搜索条件，隔离草稿与已应用状态
 * @param params 需要复制的搜索条件
 */
function cloneParams<TParams extends object>(params: TParams): TParams {
  return { ...params }
}

/**
 * 开发环境发现空 `queryKey` 时提示，避免不同列表共用缓存
 * @param queryKey 待检查的基础查询键
 */
function warnEmptyQueryKey(queryKey: readonly unknown[]) {
  if (import.meta.env.DEV && queryKey.length === 0) {
    console.warn('[数据表格] 缺少查询键（queryKey），请配置用于区分列表的键，例如 ["system", "position"]。')
  }
}

/**
 * 把分页状态重置到第一页
 * @param pagination 要重置的 TanStack 分页状态
 */
function resetPaginationToFirstPage(pagination: Ref<PaginationState>) {
  pagination.value = {
    ...pagination.value,
    pageIndex: 0,
  }
}

/**
 * 管理服务端分页查询，只使用已经应用的搜索、排序和筛选条件
 * @param options 服务端表格查询及筛选模式配置
 */
export function useServerTableQuery<TRow, TParams extends object>(
  options: UseServerTableQueryOptions<TRow, TParams>,
): UseServerTableQueryReturn<TRow, TParams> {
  // 表单直接修改 searchParams 只更新草稿；应用或重置时才写入查询条件
  const appliedSearchParams = shallowRef<TParams>(cloneParams(options.searchParams.value))

  /** 租户角色等组成的表格身份查询键 */
  const tableIdentityKey = computed<readonly unknown[]>(() => toValue(options.queryKey))

  /** 手动启动、外部开关和必填条件均由表格统一判断 */
  const queryEnabled = computed(() => toValue(options.enabled) !== false)

  /** 排序是否交给后端 */
  const usesServerSorting = computed(() => options.sortingMode === 'server')

  /** 列筛选是否交给后端 */
  const usesServerFiltering = computed(() => options.filteringMode === 'server')

  /** 表格身份加已应用条件组成的完整请求键 */
  const queryKey = computed<readonly unknown[]>(() => {
    const identityKey = tableIdentityKey.value

    warnEmptyQueryKey(identityKey)

    return createServerTableQueryKey(identityKey, {
      searchParams: appliedSearchParams.value,
      pageIndex: options.pagination.value.pageIndex,
      pageSize: options.pagination.value.pageSize,
      sorting: usesServerSorting.value
        ? (options.sorting?.value ?? [])
        : undefined,
      columnFilters: usesServerFiltering.value
        ? (options.columnFilters?.value ?? [])
        : undefined,
      filter: options.filter?.value,
      queryParams: options.queryParams?.value,
    })
  })

  /**
   * 组装本次列表请求参数并调用分页接口
   * @param root0 Vue Query 提供的请求上下文
   * @param root0.signal 本次请求的取消信号
   */
  async function queryFn({ signal }: ServerTableFetchContext) {
    const params = getAppliedRequestParams()

    const response = await options.fetchPage(params, { signal })

    return response
  }

  // 身份变化时同步回到第一页，避免新身份与旧页码短暂组成一次请求
  watch(
    () => createServerTableIdentitySignature(tableIdentityKey.value),
    (next, previous) => {
      if (next !== previous) {
        resetPaginationToFirstPage(options.pagination)
      }
    },
    { flush: 'sync' },
  )

  /** Vue Query 的分页请求及占位策略 */
  const query = useQuery({
    queryKey,
    queryFn,
    meta: options.meta,
    // 翻页和搜索可沿用旧页占位；角色、租户等身份变化后必须立即清空
    // 否则 enabled 暂停请求时，页面会一直显示上一身份的数据
    placeholderData: (previousPage, previousQuery) => {
      if (
        !queryEnabled.value
        ||
        previousQuery == null
        || !shouldKeepServerTablePlaceholder(tableIdentityKey.value, previousQuery.queryKey)
      ) {
        return undefined
      }
      return previousPage
    },
    enabled: queryEnabled,
  })

  // 只用本次查询的成功响应更新页码和每页条数，不使用占位数据或其他租户、角色的查询结果
  watch(
    () => ({
      enabled: queryEnabled.value,
      success: query.isSuccess.value,
      placeholder: query.isPlaceholderData.value,
      page: query.data.value,
      pageIndex: options.pagination.value.pageIndex,
      pageSize: options.pagination.value.pageSize,
    }),
    (snapshot) => {
      if (!snapshot.enabled || snapshot.page == null) {
        return
      }

      const next = toConvergedPagination(
        { pageIndex: snapshot.pageIndex, pageSize: snapshot.pageSize },
        snapshot.page,
        { success: snapshot.success, placeholder: snapshot.placeholder },
      )

      if (next == null) {
        return
      }
      options.pagination.value = {
        ...options.pagination.value,
        pageIndex: next.pageIndex,
        pageSize: next.pageSize,
      }
    },
  )

  /** 只读：当前已应用的完整列表请求参数（与 queryFn 同一组装路径） */
  function getAppliedRequestParams(): ServerTableApiParams<TParams> {
    return createServerTableRequestParams(
      appliedSearchParams.value,
      {
        pagination: options.pagination.value,
        serverSorting: usesServerSorting.value,
        sorting: options.sorting?.value,
        serverFiltering: usesServerFiltering.value,
        columnFilters: options.columnFilters?.value,
        filter: options.filter?.value,
        queryParams: options.queryParams?.value,
      },
    )
  }

  /**
   * 应用部分搜索条件并回到第一页
   * @param patch 要应用到搜索草稿的局部条件
   */
  function updateSearchParams(patch: Partial<TParams>) {
    resetPaginationToFirstPage(options.pagination)

    const nextSearchParams = {
      ...options.searchParams.value,
      ...patch,
    }

    options.searchParams.value = nextSearchParams
    appliedSearchParams.value = cloneParams(nextSearchParams)
  }

  /**
   * 用最新默认值替换搜索草稿和已应用条件
   * @param params 重置时使用的最新默认搜索条件
   */
  function resetSearchParams(params: TParams) {
    resetPaginationToFirstPage(options.pagination)
    options.searchParams.value = cloneParams(params)
    appliedSearchParams.value = cloneParams(params)
  }

  return {
    data: computed<TRow[]>(() => queryEnabled.value
      ? (query.data.value?.data ?? [])
      : []),
    hasResult: computed(() => queryEnabled.value && query.data.value != null && !query.isPlaceholderData.value),
    total: computed(() => queryEnabled.value
      ? (query.data.value?.total ?? 0)
      : 0),
    totalPages: computed(() => queryEnabled.value ? query.data.value?.totalPages : undefined),
    loading: query.isFetching,
    // isPending 也覆盖请求发出前的等待，避免先显示空态再显示加载遮罩
    firstLoading: computed(() => queryEnabled.value && query.isPending.value),
    // 查询暂停时隐藏上次的错误，避免用户通过重试按钮重新发起查询
    error: computed(() => queryEnabled.value ? query.error.value : null),
    getAppliedRequestParams,
    updateSearchParams,
    resetSearchParams,
    /** enabled 为 false 时直接返回，不会启动查询，也不会留到启用后再执行 */
    refetch: async () => {
      if (!queryEnabled.value) {
        return
      }
      await nextTick()
      // 等待查询键更新时，启用条件可能发生变化，因此发请求前再检查一次
      if (!queryEnabled.value) {
        return
      }
      await query.refetch({ cancelRefetch: false })
    },
  }
}

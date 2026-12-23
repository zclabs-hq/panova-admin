import type { LocationQuery, LocationQueryRaw } from '@panova/framework/router'
import type { LogSearchParams } from '@panova/framework/service/api'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { getNamespace } from '@panova/framework/router/namespaces'
import { buildNamespacePath } from '@panova/framework/router/transform'
import { useAuthStore } from '@panova/framework/stores/auth'
import { onMounted, watch } from 'vue'

/** 允许通过追踪标识关联跳转的日志模块 */
export type LogPageKind = 'operation' | 'data-change' | 'login' | 'api' | 'exception'

/** 日志模块的相对路径；导航时再加上当前后台的路径前缀 */
const LOG_PAGE_PATH = {
  'operation': '/log/operation',
  'data-change': '/log/data-change',
  'login': '/log/login',
  'api': '/log/api',
  'exception': '/log/exception',
} satisfies Record<LogPageKind, string>

/** 关联跳转通过地址栏 query 传递的筛选条件 */
export interface LogRouteFilters {
  traceId?: string
  /** 查询起始时间，包含该时刻 */
  from?: string
  /** 查询结束时间，不包含该时刻 */
  to?: string
  fingerprint?: string
  tableName?: string
  rowId?: string
  apiLogId?: string
}

/** 允许通过路由携带的日志筛选字段白名单 */
const LOG_ROUTE_FILTER_KEYS: (keyof LogRouteFilters)[] = [
  'traceId',
  'from',
  'to',
  'fingerprint',
  'tableName',
  'rowId',
  'apiLogId',
]

/**
 * 关联条件转成五类日志共有的查询条件；起止时间缺一端时不传，由后端按近 7 天查询
 * @param filters 地址栏带来的关联条件
 */
export function toLogSearchParams(filters: LogRouteFilters): LogSearchParams {
  return {
    traceId: filters.traceId ?? '',
    recordedAt: filters.from && filters.to
      ? [filters.from, filters.to]
      : undefined,
  }
}

/**
 * 从地址栏 query 读取非空的关联筛选条件
 * @param query 当前路由查询参数
 */
export function readLogRouteFilters(query: LocationQuery): LogRouteFilters {
  const filters: LogRouteFilters = {}

  for (const key of LOG_ROUTE_FILTER_KEYS) {
    const value = query[key]

    if (typeof value === 'string' && value.trim()) {
      filters[key] = value.trim()
    }
  }
  return filters
}

/** 在当前后台内打开关联日志，筛选条件放在地址栏 query 中 */
export function useLogNavigation() {
  const { navigateTo } = useNavigation()

  /** 当前账号、后台身份和权限状态 */
  const authStore = useAuthStore()

  /**
   * 生成当前后台内的日志路径，并附带非空关联条件
   * @param page 目标日志页面标识
   * @param filters 跳转时附带的关联筛选条件
   */
  function locationFor(page: LogPageKind, filters: LogRouteFilters = {}) {
    const namespace = authStore.activeNamespace ?? getNamespace('workspace')

    const query: LocationQueryRaw = {}

    for (const [key, value] of Object.entries(filters)) {
      if (page !== 'data-change' && (key === 'tableName' || key === 'rowId')) {
        continue
      }
      if (page !== 'operation' && key === 'apiLogId') {
        continue
      }
      if (value?.trim()) {
        query[key] = value.trim()
      }
    }
    return {
      path: buildNamespacePath(LOG_PAGE_PATH[page], namespace),
      query,
    }
  }

  /**
   * 通过统一导航打开指定日志模块
   * @param page 目标日志页面标识
   * @param filters 跳转时附带的关联筛选条件
   */
  function open(page: LogPageKind, filters: LogRouteFilters = {}) {
    return navigateTo(locationFor(page, filters))
  }

  return { locationFor, open }
}

/**
 * 将关联跳转的路由条件交给缓存页面，读取后立即移除，避免重复覆盖用户查询
 * 首次条件仍由页面初始化读取
 *
 * @param apply 路由条件变化后应用到页面的回调
 */
export function useLogRouteFilters(apply: (filters: LogRouteFilters) => void | Promise<void>): void {
  const { route, replaceTo } = useNavigation()

  /** 创建时的页面路径，用于排除其他缓存页面的路由变化 */
  const pagePath = route.path

  onMounted(() => {
    if (Object.keys(readLogRouteFilters(route.query)).length > 0) {
      void replaceTo({ path: pagePath })
    }
  })

  watch(() => route.fullPath, async () => {
    if (route.path !== pagePath) {
      return
    }

    const filters = readLogRouteFilters(route.query)

    if (Object.keys(filters).length === 0) {
      return
    }
    await replaceTo({ path: pagePath })
    await apply(filters)
  })
}

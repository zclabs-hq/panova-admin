import { isRetryableRequestError } from '@panova/framework/service/request-error'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { MutationCache, QueryCache, QueryClient } from '@tanstack/vue-query'

/** 自动查询允许的最大重试次数，业务拒绝由重试判定排除 */
const MAX_QUERY_RETRIES = 2

/** 全局 TanStack Query 客户端，统一提示请求错误，并供身份切换时清空缓存 */
export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      // fetchQuery 等命令式读取会把错误交给调用方，只有组件订阅的查询才统一提示
      if (query.getObserversCount() === 0) {
        return
      }
      toastRequestError(error)
    },
  }),
  mutationCache: new MutationCache({
    onError: toastRequestError,
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: (failureCount, error) =>
        failureCount < MAX_QUERY_RETRIES && isRetryableRequestError(error),
      refetchOnWindowFocus: false,
    },
  },
})

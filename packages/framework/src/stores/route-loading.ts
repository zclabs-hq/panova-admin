import type { RouteLocationNormalized, RouteLocationNormalizedLoaded } from 'vue-router'
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'

/** 尚未确认的页面导航 */
export interface PendingRouteNavigation {
  /** 导航守卫提供的目标路由，清理时按对象比对 */
  to: RouteLocationNormalized
  /** 发起导航时已确认的路由 */
  from: RouteLocationNormalizedLoaded
}

/** 页面切换期间的加载状态；只描述在途导航，不改变当前路由 */
export const useRouteLoadingStore = defineStore('route-loading', () => {
  /** 当前在途导航；按目标路由对象清理，避免旧导航的回调清掉后发导航 */
  const pendingNavigation = shallowRef<Nullable<PendingRouteNavigation>>(null)

  /** 正在加载的目标路由 */
  const pendingRoute = computed(() => pendingNavigation.value?.to ?? null)

  /**
   * 记录新的在途导航；同页 query/hash 更新不显示页面加载状态
   * @param to 导航守卫提供的目标路由
   * @param from 当前已确认的路由
   */
  function beginRouteLoading(to: RouteLocationNormalized, from: RouteLocationNormalizedLoaded) {
    pendingNavigation.value = to.path === from.path
      ? null
      : { to, from }
  }

  /**
   * 结束页面加载状态
   * @param route 指定时只清理对应导航；省略时用于主动取消
   */
  function finishRouteLoading(route?: RouteLocationNormalized) {
    if (route !== undefined && pendingNavigation.value?.to !== route)
      return
    pendingNavigation.value = null
  }

  return {
    pendingNavigation,
    pendingRoute,
    beginRouteLoading,
    finishRouteLoading,
  }
})

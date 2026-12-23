import type { InjectionKey } from 'vue'
import type { TourContext, TourDefinition, TourId } from './types'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { usePageTour } from '@panova/framework/composables/usePageTour'
import { TOUR_ANCHOR, tourTarget } from '@panova/framework/constants/tour'
import { useViewport } from '@panova/utils/composables/useViewport'
import { until, usePreferredReducedMotion } from '@vueuse/core'
import { inject, nextTick, onActivated, onDeactivated, onMounted, onUnmounted, provide, shallowReactive } from 'vue'
import { getTours } from './registry'

/** 页面登记的准备函数，用户取消或界面没有就绪时返回 false */
type TourHost = () => Promise<boolean>

/** 按可见范围分好的导览列表 */
interface TourGroups {
  /** 任何页面都可用的导览 */
  global: TourDefinition[]
  /** 当前页面有对应区域的导览 */
  page: TourDefinition[]
}

/** 外壳提供给顶栏菜单和各页面的导览入口 */
interface TourController {
  /** 列出当前可用的导览，菜单打开时调用 */
  listTours: () => TourGroups
  /** 按编号启动导览 */
  startTour: (id: TourId) => Promise<void>
  /** 登记页面的准备函数，返回注销方法 */
  registerHost: (id: TourId, host: TourHost) => () => void
}

/** 导览入口的注入键 */
const TOUR_KEY: InjectionKey<TourController> = Symbol('tour')

/** 跨页启动时等待目标页面挂载并登记准备函数的最长时间 */
const HOST_TIMEOUT = 2000

/** 外壳挂载时创建导览入口，同一时间只运行一条导览 */
export function provideTour() {
  const { route, navigateTo, hasMenuRoute } = useNavigation()

  const { startTour: drive } = usePageTour()

  const { isMobile } = useViewport()

  const reducedMotion = usePreferredReducedMotion()

  const hosts = shallowReactive(new Map<TourId, TourHost>())

  /** 生成步骤时的界面状态 */
  function context(): TourContext {
    return { isMobile: isMobile.value, hasMenuRoute, start: startTour }
  }

  /** 按权限、偏好和当前页面区域筛出可用导览，分成全局和本页两组 */
  function listTours(): TourGroups {
    const current = context()

    const tours = getTours().filter(tour => tour.available?.(current) ?? true)

    return {
      global: tours.filter(tour => tour.scope === 'global'),
      page: tours.filter(tour => tour.scope === 'page'),
    }
  }

  /**
   * 不在导览所在页面时先跳转，页面登记了准备函数时等它完成，再按当前界面生成步骤
   * @param id 导览编号
   */
  async function startTour(id: TourId) {
    const tour = getTours().find(item => item.id === id)

    if (!tour || tour.available?.(context()) === false)
      return

    const path = tour.path?.()

    const entering = path !== undefined && route.path !== path

    if (entering && await navigateTo(path))
      return

    // 跨页时淡入新页面，已在目标页时沿用页内的切换动画
    if (entering && reducedMotion.value !== 'reduce') {
      await nextTick()
      document.querySelector(tourTarget(TOUR_ANCHOR.PAGE_CONTENT))?.animate?.(
        [
          { opacity: 0.4 },
          { opacity: 1 },
        ],
        { duration: 200, easing: 'ease-out' },
      )
    }

    await drive(async () => {
      if (tour.host) {
        await until(() => hosts.get(id)).toBeTruthy({ timeout: HOST_TIMEOUT })

        const host = hosts.get(id)

        if (!host || !(await host()))
          return []
      }
      return tour.steps(context())
    })
  }

  /**
   * 登记页面的准备函数，同一导览只保留最后登记的那个
   * @param id 导览编号
   * @param host 准备函数
   * @returns 注销方法，只注销自己登记的那个
   */
  function registerHost(id: TourId, host: TourHost) {
    hosts.set(id, host)
    return () => {
      if (hosts.get(id) === host)
        hosts.delete(id)
    }
  }

  provide(TOUR_KEY, { listTours, startTour, registerHost })
}

/**
 * 读取外壳提供的导览入口
 *
 * @returns 列出与启动导览的方法
 */
export function useTour(): TourController {
  const controller = inject(TOUR_KEY)

  if (!controller)
    throw new Error('useTour must be used inside ShellLayout')

  return controller
}

/**
 * 页面登记导览的准备函数，例如先切到对应分区；只有当前显示的页面实例参与，缓存中的实例不响应
 *
 * @param id 导览编号
 * @param host 准备函数，用户取消或界面没有就绪时返回 false
 */
export function useTourHost(id: TourId, host: TourHost) {
  const { registerHost } = useTour()

  let unregister: (() => void) | undefined

  /** 挂载或从缓存恢复时登记 */
  function register() {
    unregister?.()
    unregister = registerHost(id, host)
  }

  /** 离开或卸载时注销 */
  function release() {
    unregister?.()
    unregister = undefined
  }

  onMounted(register)
  onActivated(register)
  onDeactivated(release)
  onUnmounted(release)
}

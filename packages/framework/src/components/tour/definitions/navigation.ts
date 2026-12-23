import type { TourDefinition } from '../types'
import { PanelLeft } from '@lucide/vue'
import { tourStep } from '@panova/framework/composables/usePageTour'
import { ROUTE_PATH } from '@panova/framework/constants'
import { getNavMode } from '@panova/framework/constants/nav-mode'
import { TOUR_ANCHOR, tourTarget } from '@panova/framework/constants/tour'
import { t } from '@panova/framework/locales'
import { buildNamespacePath } from '@panova/framework/router/route-path'
import { useAppStore } from '@panova/framework/stores/app'
import { useAuthStore } from '@panova/framework/stores/auth'
import { joinHints } from './hints'

/** 导航设置：转到个人中心的偏好设置，介绍导航模式、样式和顶栏开关；用户亲自选择的样式按原有流程保存 */
export const navigationTour: TourDefinition = {
  id: 'navigation',
  titleKey: 'shell.tour.navigationTitle',
  icon: PanelLeft,
  scope: 'global',
  host: true,
  /** 有当前后台且能进入个人中心时可用 */
  available() {
    const authStore = useAuthStore()

    return Boolean(authStore.activeNamespace) && authStore.hasPerm('sys:user:me:profile')
  },
  /** 当前后台的个人中心 */
  path() {
    const namespace = useAuthStore().activeNamespace

    return namespace
      ? buildNamespacePath(ROUTE_PATH.PROFILE, namespace)
      : undefined
  },
  /**
   * 导航模式、导航样式、导航微调和顶栏设置，用户可以在导览中直接点选
   * @param context 当前界面状态
   */
  steps(context) {
    const steps = [
      tourStep(tourTarget(TOUR_ANCHOR.NAVIGATION_MODE), t('preferences.navMode'), t(context.isMobile ? 'shell.tour.mobileMode' : 'shell.tour.mode')),
      tourStep(tourTarget(TOUR_ANCHOR.NAVIGATION_STYLE), t('preferences.layoutMode'), t('shell.tour.style')),
      tourStep(tourTarget(TOUR_ANCHOR.NAVIGATION_DETAILS), t('shell.tour.detailsTitle'), t('shell.tour.sidebarDetails'), {
        /**
         * 用户可以在上一步改导航模式，进入本步时再读取当前可用的选项
         * @param popover 当前步骤的浮层
         */
        onPopoverRender(popover) {
          const mode = getNavMode(useAppStore().settings.navMode)

          const hints = [
            t(mode.hasSidebar ? 'shell.tour.sidebarDetails' : 'shell.tour.headerDetails'),
          ]

          if (mode.value === 'side-single')
            hints.push(t('shell.tour.fullWidthHint'))
          popover.description.textContent = joinHints(hints)
        },
      }),
      tourStep(tourTarget(TOUR_ANCHOR.PROFILE_TOPBAR), t('preferences.section.topbar'), t('shell.tour.topbar')),
    ]

    return steps.map(step => ({ ...step, disableActiveInteraction: false }))
  },
}

import type { DriveStep, Popover } from 'driver.js'
import type { TourContext, TourDefinition } from '../types'
import { Compass } from '@lucide/vue'
import { tourStep } from '@panova/framework/composables/usePageTour'
import { MY_MESSAGE_PERMISSION } from '@panova/framework/constants'
import { getNavMode, hasSideNav } from '@panova/framework/constants/nav-mode'
import { TOUR_ANCHOR, tourTarget } from '@panova/framework/constants/tour'
import { t } from '@panova/framework/locales'
import { useAppStore } from '@panova/framework/stores/app'
import { useAuthStore } from '@panova/framework/stores/auth'
import { joinHints } from './hints'
import { navigationTour } from './navigation'

/** 侧栏外层的定位容器含留白，导览高亮里面的卡片，高亮框才贴合侧栏可见边缘 */
const SIDE_NAV_CARD = `${tourTarget(TOUR_ANCHOR.SIDE_NAV)} > [data-sidebar="sidebar"]`

/**
 * 菜单步骤：移动端指向抽屉按钮，顶部模式指向横排菜单，其余指向侧栏
 *
 * @param context 当前界面状态
 * @returns 第一步，以及顶部或侧边横排模式下介绍另一块菜单区的第二步
 */
function menuSteps(context: TourContext): DriveStep[] {
  const mode = getNavMode(useAppStore().settings.navMode)

  if (context.isMobile) {
    return [
      tourStep(tourTarget(TOUR_ANCHOR.MOBILE_MENU), t('nav.menu'), t('shell.tour.mobileMenu')),
    ]
  }

  const steps = [
    tourStep(mode.headerSpansPage
      ? tourTarget(TOUR_ANCHOR.TOP_MENU)
      : SIDE_NAV_CARD, t('nav.menu'), t(mode.descKey)),
  ]

  // 顶部单栏、顶部双栏的下级在侧栏，侧边横排的下级在顶栏；当前一级是页面时这块区域不渲染，跳过本步
  if (mode.hasHeaderMenu && hasSideNav(mode)) {
    const subMenu = mode.headerSpansPage
      ? tourStep(SIDE_NAV_CARD, t('shell.tour.subMenuTitle'), t(mode.hasRail ? 'shell.tour.subMenuRail' : 'shell.tour.subMenuSide'))
      : tourStep(tourTarget(TOUR_ANCHOR.TOP_MENU), t('shell.tour.subMenuTitle'), t('shell.tour.subMenuHeader'))

    if (typeof subMenu.element === 'string' && document.querySelector(subMenu.element))
      steps.push(subMenu)
  }
  return steps
}

/**
 * 身份步骤按当前状态说明：代入他人、平台后台或所在租户
 *
 * @returns 说明文案键
 */
function identityHintKey() {
  const authStore = useAuthStore()

  if (authStore.isImpersonating)
    return 'shell.tour.identityImpersonating'
  return authStore.isPlatformWorkspace ? 'shell.tour.identityPlatform' : 'shell.tour.identityTenant'
}

/**
 * 最后一步保留完成按钮，导航设置导览可用时再给出第二个去向
 *
 * @param context 当前界面状态
 * @returns 头像步骤的浮层配置，没有第二个去向时为空
 */
function accountPopover(context: TourContext): Popover | undefined {
  if (navigationTour.available?.(context) === false)
    return

  return {
    showButtons: ['close', 'next'],
    /**
     * 设置入口随最后一步渲染，完成按钮沿用 Driver.js 的关闭行为
     * @param popover 当前浮层的按钮容器
     * @param opts 当前导览实例
     */
    onPopoverRender(popover, opts) {
      const button = document.createElement('button')

      button.type = 'button'
      button.className = 'driver-popover-footer-btn'
      button.textContent = t('shell.tour.viewSettings')
      button.addEventListener('click', async () => {
        if (opts.config.animate === true) {
          const overlay = popover.wrapper.parentElement?.querySelector(':scope > .driver-overlay')

          const fade = { duration: 140, easing: 'ease-in' }

          await Promise.allSettled([popover.wrapper, overlay].map(el => el?.animate?.({
            opacity: [1, 0],
          }, fade)?.finished))
          // 淡出期间仍可按 Esc 退出，也可以用方向键回到上一步
          if (!button.isConnected || opts.driver.getActiveIndex() !== opts.index)
            return
        }
        opts.driver.destroy()
        await context.start(navigationTour.id)
      }, { once: true })
      popover.footerButtons.append(button)
    },
  }
}

/** 后台导览：按当前布局和可见入口介绍外壳，进度只计算本次会展示的入口 */
export const shellTour: TourDefinition = {
  id: 'shell',
  titleKey: 'shell.tour.title',
  icon: Compass,
  scope: 'global',
  /**
   * 菜单、搜索、任务、消息、标签页和头像，按偏好和权限取舍
   * @param context 当前界面状态
   */
  steps(context) {
    const settings = useAppStore().settings

    const authStore = useAuthStore()

    const steps = menuSteps(context)

    if (document.querySelector(tourTarget(TOUR_ANCHOR.IDENTITY)))
      steps.push(tourStep(tourTarget(TOUR_ANCHOR.IDENTITY), t('shell.tour.identityTitle'), t(identityHintKey())))

    if (settings.searchVisible)
      steps.push(tourStep(tourTarget(TOUR_ANCHOR.MENU_SEARCH), t('preferences.globalSearch'), t('shell.tour.search')))

    steps.push(tourStep(tourTarget(TOUR_ANCHOR.TASKS), t('task.entry.title'), t('shell.tour.tasks')))
    if (authStore.hasPerm(MY_MESSAGE_PERMISSION))
      steps.push(tourStep(tourTarget(TOUR_ANCHOR.MESSAGES), t('notification.title'), t('shell.tour.messages')))

    if (settings.multiTabVisible) {
      const hints = [
        t('shell.tour.tabs'),
      ]

      if (!context.isMobile)
        hints.push(t('shell.tour.tabMenu'))
      if (settings.multiTabDraggable)
        hints.push(t('shell.tour.dragTabs'))
      steps.push(
        tourStep(tourTarget(TOUR_ANCHOR.TABS), t('preferences.multiTab'), joinHints(hints)),
        tourStep(tourTarget(TOUR_ANCHOR.TAB_LIST), t('shell.tour.tabListTitle'), t('shell.tour.tabList')),
      )
    }

    const account = accountPopover(context)

    steps.push(tourStep(tourTarget(TOUR_ANCHOR.ACCOUNT), t('shell.userMenu.account'), t(account ? 'shell.tour.profile' : 'shell.tour.account'), account))
    return steps
  },
}

import type { Driver, DriveStep, Popover } from 'driver.js'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { t } from '@panova/framework/locales'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { usePreferredReducedMotion } from '@vueuse/core'
import { onDeactivated, onScopeDispose, watch } from 'vue'

/**
 * 用稳定的 DOM 标记定位步骤，Vue 重绘后仍能找到对应控件
 * @param element 高亮位置的选择器，由 `tourTarget()` 按定位点生成
 * @param title 步骤标题
 * @param description 当前步骤的操作说明
 * @param popover 该步骤特有的按钮或回调
 * @returns Driver.js 导览步骤
 */
export function tourStep(element: string, title: string, description: string, popover?: Popover): DriveStep {
  return {
    element,
    popover: { title, description, ...popover },
  }
}

/**
 * 页面导览按需加载，切换页面或身份时结束当前步骤并作废尚未完成的启动
 * @returns 启动当前页面导览的方法
 */
export function usePageTour() {
  const { route } = useNavigation()

  const authStore = useAuthStore()

  const reducedMotion = usePreferredReducedMotion()

  const guard = useRaceGuard()

  let active: Driver | undefined

  /** 清理遮罩、键盘监听与等待中的启动 */
  function stopTour() {
    guard.invalidate()
    active?.destroy()
    active = undefined
  }

  /**
   * 界面准备好后启动导览，放弃切换分区时允许返回空步骤
   * @param getSteps 根据当前页面、权限和偏好生成步骤
   */
  async function startTour(getSteps: () => DriveStep[] | Promise<DriveStep[]>) {
    stopTour()
    await guard.run(async (isStale) => {
      const steps = await getSteps()

      if (!steps.length || isStale())
        return

      const [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css')])

      if (isStale() || authStore.isSwitchingIdentity || authStore.isPageOutletSuspended)
        return

      active = driver({
        steps,
        popoverClass: 'panova-tour',
        animate: reducedMotion.value !== 'reduce',
        smoothScroll: reducedMotion.value !== 'reduce',
        disableActiveInteraction: true,
        showProgress: true,
        progressText: '{{current}} / {{total}}',
        prevBtnText: t('shell.tour.previous'),
        nextBtnText: t('shell.tour.next'),
        doneBtnText: t('shell.tour.done'),
        closeBtnLabel: t('common.close'),
        onElementMissing: (_element, _step, { driver: tour }) => tour.destroy(),
      })
      active.drive()
    })
  }

  watch([
    () => route.fullPath,
    () => authStore.isSwitchingIdentity,
    () => authStore.isPageOutletSuspended,
  ], stopTour, { flush: 'sync' })
  onDeactivated(stopTour)
  onScopeDispose(stopTour)
  return { startTour }
}

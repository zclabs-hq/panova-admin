import type { TourDefinition } from '../types'
import { PanelsTopLeft } from '@lucide/vue'
import { tourStep } from '@panova/framework/composables/usePageTour'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { t } from '@panova/framework/locales'
import { useAuthStore } from '@panova/framework/stores/auth'
import { visiblePageTarget } from './page-target'

/** 按编辑态从卡片到操作栏的顺序排列，没有卡片时只介绍操作栏 */
const DASHBOARD_STEPS = [
  { anchor: TOUR_ANCHOR.DASHBOARD_DRAG, titleKey: 'shell.tour.dashboardDragTitle', descriptionKey: 'shell.tour.dashboardDrag' },
  { anchor: TOUR_ANCHOR.DASHBOARD_CARD_ACTIONS, titleKey: 'shell.tour.dashboardCardTitle', descriptionKey: 'shell.tour.dashboardCard' },
  { anchor: TOUR_ANCHOR.DASHBOARD_LIBRARY, titleKey: 'shell.tour.dashboardLibraryTitle', descriptionKey: 'shell.tour.dashboardLibrary' },
  { anchor: TOUR_ANCHOR.DASHBOARD_TOOLBAR, titleKey: 'shell.tour.dashboardSaveTitle', descriptionKey: 'shell.tour.dashboardSave' },
]

/** 首页布局：转到首页并进入编辑态，介绍拖动、宽度、管理卡片和保存；导览结束后停在编辑态，用户接着调整 */
export const dashboardTour: TourDefinition = {
  id: 'dashboard-layout',
  titleKey: 'shell.userMenu.dashboardLayout',
  icon: PanelsTopLeft,
  scope: 'global',
  host: true,
  /**
   * 当前后台有首页时可用
   * @param context 当前界面状态
   */
  available: context => Boolean(useAuthStore().activeNamespace?.defaultPath) && context.hasMenuRoute('Dashboard'),
  path: () => useAuthStore().activeNamespace?.defaultPath,
  steps: () => DASHBOARD_STEPS.flatMap((step) => {
    const element = visiblePageTarget(step.anchor)

    return element
      ? [
          tourStep(element, t(step.titleKey), t(step.descriptionKey)),
        ]
      : []
  }),
}

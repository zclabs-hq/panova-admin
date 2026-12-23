import type { EventBusKey } from '@vueuse/core'

export { default as DashboardWidgetCard } from './components/DashboardWidgetCard.vue'

/** 通知指定工作区的首页进入布局编辑，路径用于区分缓存中的页面 */
export const EDIT_DASHBOARD_LAYOUT: EventBusKey<string> = Symbol('edit-dashboard-layout')

import type { TabCloseGuard } from '@panova/framework/stores/multi-tab'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import { onScopeDispose } from 'vue'
import { useRoute } from 'vue-router'

/**
 * 为当前页面所在的页签登记关闭前确认，关闭单个、批量关闭和刷新页签前都会调用
 * 页面切到后台缓存时仍然有效，页面卸载时注销
 *
 * @param guard 关闭前确认
 * @param guard.shouldConfirm 是否需要确认，通常是有未保存的修改
 * @param guard.confirm 询问用户是否放弃修改，允许关闭时返回 true
 */
export function useTabCloseGuard(guard: TabCloseGuard) {
  const route = useRoute()

  /** 已打开页签及其关闭前确认 */
  const tabStore = useMultiTabStore()

  onScopeDispose(tabStore.registerCloseGuard(route.fullPath, guard))
}

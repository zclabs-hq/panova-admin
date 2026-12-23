import { t } from '@panova/framework/locales'
import { toast } from '@panova/ui/lib/toast'

/** 页面资源加载失败提示的固定 ID，连续失败只保留一条 */
const PRELOAD_ERROR_TOAST_ID = 'page-preload-error'

/**
 * 发版后旧页面请求已删除的分包会失败，提示用户刷新到新版本
 * 不自动刷新，避免丢失其他页签中未保存的内容；错误继续抛出，由路由 onError 撤回加载状态
 */
export function setupPreloadErrorNotice() {
  window.addEventListener('vite:preloadError', () => {
    toast.error(t('error.pageLoadFailed'), {
      id: PRELOAD_ERROR_TOAST_ID,
      duration: Number.POSITIVE_INFINITY,
      action: {
        label: t('common.refresh'),
        onClick: () => window.location.reload(),
      },
    })
  })
}

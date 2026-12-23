import { t } from '@panova/framework/locales'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'

/** 管理按钮加载状态演示，完成后恢复按钮并显示结果 */
export function useButtonPlayground() {
  /** 演示按钮是否处于加载中 */
  const { state: loading, setTrue: startLoading, setFalse: stopLoading } = useBoolean()

  /** 保持 1500 毫秒加载态后恢复可点击状态 */
  async function handleLoading() {
    startLoading()
    await new Promise(complete => setTimeout(complete, 1500))
    stopLoading()
    toast.success(t('page.playground.toast.complete'))
  }

  return { loading, handleLoading }
}

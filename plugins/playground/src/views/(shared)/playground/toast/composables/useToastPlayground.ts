import { t } from '@panova/framework/locales'
import { toast } from '@panova/ui/lib/toast'
import { ref } from 'vue'

/** 一次触发四种提示，演示堆叠和样式 */
function handleTriggerAll() {
  toast.success(t('page.playground.toast.first'))
  toast.warning(t('page.playground.toast.second'), {
    description: t('page.playground.toast.invalidData'),
  })
  toast.error(t('page.playground.toast.third'), {
    description: t('page.playground.toast.timeout'),
  })
  toast.info(t('page.playground.toast.fourth'))
}

/**
 * 创建延迟 1500 毫秒完成的演示任务
 * @param ok 是否让任务成功
 */
function fakePromise(ok = true) {
  return new Promise<string>((complete, reject) => {
    setTimeout(() => (ok
      ? complete(t('page.playground.toast.result'))
      : reject(new Error(t('page.playground.toast.failed')))), 1500)
  })
}

/** 管理提示演示中的加载状态、延迟结果和批量触发 */
export function useToastPlayground() {
  /** 当前加载提示的 ID，用于完成后关闭 */
  const loadingId = ref<string | number>()

  /** 三秒后将加载提示切换为成功提示 */
  function handleLoadingToSuccess() {
    loadingId.value = toast.loading(t('page.playground.toast.processing'), {
      description: t('page.playground.toast.syncing'),
    })
    setTimeout(() => {
      toast.dismiss(loadingId.value)
      toast.success(t('page.playground.toast.synced'), {
        description: t('page.playground.toast.saved'),
      })
    }, 3000)
  }

  return {
    toast,
    handleLoadingToSuccess,
    handleTriggerAll,
    fakePromise,
  }
}

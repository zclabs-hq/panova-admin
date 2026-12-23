import { toast } from '@panova/ui/lib/toast'
import { ref } from 'vue'

/** 一次触发四种提示，演示堆叠和样式 */
function handleTriggerAll() {
  toast.success('操作 1 成功')
  toast.warning('操作 2 风险', { description: '部分数据未通过校验' })
  toast.error('操作 3 失败', { description: '网络连接超时' })
  toast.info('操作 4 排队中')
}

/**
 * 创建延迟 1500 毫秒完成的演示任务
 * @param ok 是否让任务成功
 */
function fakePromise(ok = true) {
  return new Promise<string>((complete, reject) => {
    setTimeout(() => (ok
      ? complete('任务结果')
      : reject(new Error('任务失败'))), 1500)
  })
}

/** 管理提示演示中的加载状态、延迟结果和批量触发 */
export function useToastPlayground() {
  /** 当前加载提示的 ID，用于完成后关闭 */
  const loadingId = ref<string | number>()

  /** 三秒后将加载提示切换为成功提示 */
  function handleLoadingToSuccess() {
    loadingId.value = toast.loading('正在处理', { description: '同步中，预计 3 秒' })
    setTimeout(() => {
      toast.dismiss(loadingId.value)
      toast.success('同步完成', { description: '数据已写入服务器' })
    }, 3000)
  }

  return {
    toast,
    handleLoadingToSuccess,
    handleTriggerAll,
    fakePromise,
  }
}

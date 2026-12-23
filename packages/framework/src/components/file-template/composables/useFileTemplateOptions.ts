import { toastRequestError } from '@panova/framework/service/request-toast'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { shallowRef } from 'vue'

/**
 * 打开弹框时读取可用模板，弹框重新打开或关闭后忽略上次请求的结果
 *
 * @param fetchOptions 按当前业务读取模板，接收取消信号
 * @returns 模板列表、读取状态、失败标记和读取、清空方法
 */
export function useFileTemplateOptions<T>(fetchOptions: (signal: AbortSignal) => Promise<T[]>) {
  const guard = useRaceGuard()

  const options = shallowRef<T[]>([])

  const failed = shallowRef(false)

  let controller: Nullable<AbortController> = null

  /** 清空列表并取消进行中的读取 */
  function reset() {
    controller?.abort()
    controller = null
    guard.invalidate()
    options.value = []
    failed.value = false
  }

  /**
   * 重新读取可用模板
   *
   * @returns 当前请求读取到的模板；请求失败、取消或被新的请求取代时返回 undefined
   */
  async function load(): Promise<T[] | undefined> {
    // 1. 取消上次读取，清空旧选项
    reset()
    controller = new AbortController()

    const { signal } = controller

    // 2. 只保存当前请求的结果，过期或取消的请求不提示错误
    return guard.run(async (isStale) => {
      try {
        const rows = await fetchOptions(signal)

        if (isStale() || signal.aborted)
          return
        options.value = rows
        failed.value = false
        return rows
      }
      catch (error) {
        if (isStale() || signal.aborted)
          return
        failed.value = true
        toastRequestError(error)
      }
    })
  }

  return {
    options,
    loading: guard.loading,
    failed,
    load,
    reset,
  }
}

import type { FileTemplatePreviewParams } from '@panova/framework/service/api'
import { fetchFileTemplatePreview } from '@panova/framework/service/api'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { onScopeDispose, ref, shallowRef } from 'vue'

/**
 * 用示例数据预览编辑中的模板，重新预览或结束编辑时取消上一次请求并忽略其结果
 *
 * @returns 预览文件、错误和操作
 */
export function useFileTemplatePreview() {
  /** 只采用最后一次预览的结果 */
  const guard = useRaceGuard()

  /** 生成好的示例文件 */
  const file = shallowRef<Nullable<File>>(null)

  /** 生成失败的原因 */
  const error = ref('')

  /** 进行中的请求 */
  let controller: Nullable<AbortController> = null

  /**
   * 生成示例文件
   *
   * @param params 编辑中的内容（编辑时携带 id）
   * @param name 预览文件名
   */
  async function show(params: FileTemplatePreviewParams, name: string) {
    // 1. 取消上次预览，清除旧结果
    controller?.abort()
    controller = new AbortController()
    file.value = null
    error.value = ''

    // 2. 请求示例文件，只采用尚未取消且仍有效的结果
    const { signal } = controller

    await guard.run(async (isStale) => {
      try {
        const blob = await fetchFileTemplatePreview(params, signal)

        if (!isStale() && !signal.aborted) {
          file.value = new File([blob], name, { type: blob.type })
        }
      }
      catch (reason) {
        if (!isStale() && !signal.aborted) {
          error.value = reason instanceof Error
            ? reason.message
            : String(reason)
        }
      }
    })
  }

  /** 结束预览并丢弃结果 */
  function close() {
    controller?.abort()
    controller = null
    guard.invalidate()
    file.value = null
    error.value = ''
  }

  onScopeDispose(close)

  return {
    loading: guard.loading,
    file,
    error,
    show,
    close,
  }
}

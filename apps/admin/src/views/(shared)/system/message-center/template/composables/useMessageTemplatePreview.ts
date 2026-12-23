import type { MessageTemplatePreviewParams, MessageTemplatePreviewResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import type { TemplatePreviewTarget } from '../shared/template-form'
import { t } from '@panova/framework/locales'
import { fetchMessageTemplatePreview } from '@panova/framework/service/api'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useDebounceFn } from '@vueuse/core'
import { ref, shallowRef } from 'vue'

/** 停止编辑多久后刷新预览，毫秒 */
const PREVIEW_DEBOUNCE_MS = 500

/**
 * 模板预览：用变量示例值渲染编辑中的一个渠道、一种语言，结果与实际发送使用同一处理流程
 * 编辑时自动刷新；模板写错时把后端提示显示在预览区，不弹出提示打断输入
 *
 * @param target 编辑中的模板 ID 或新建模板的场景编码
 * @returns 预览状态与操作
 */
export function useMessageTemplatePreview(target: Ref<Nullable<TemplatePreviewTarget>>) {
  /** 请求进行中 */
  const { state: loading, setTrue: startLoading, setFalse: stopLoading } = useBoolean()

  /** 最近一次的预览结果 */
  const result = shallowRef<Nullable<MessageTemplatePreviewResult>>(null)

  /** 最近一次失败的原因 */
  const error = ref('')

  /** 最近一次预览请求的序号，内容变化后丢弃过期结果 */
  let requestId = 0

  /**
   * 预览编辑中的内容
   *
   * @param params 渠道、语言和内容
   */
  async function run(params: MessageTemplatePreviewParams) {
    // 1. 为本次预览分配序号，后发请求会使前面的结果失效
    // 变量范围，请求期间不跟随抽屉切换
    const scope = target.value

    if (scope == null) {
      return
    }
    requestId += 1

    const current = requestId

    // 2. 请求后端渲染，只让最新请求更新结果和错误提示
    startLoading()
    try {
      const data = await fetchMessageTemplatePreview({
        ...params,
        ...scope,
      })

      if (current === requestId) {
        result.value = data
        error.value = ''
      }
    }
    catch (reason) {
      if (current === requestId) {
        result.value = null
        error.value = reason instanceof Error && reason.message
          ? reason.message
          : t('http.operationFailed')
      }
    }
    finally {
      // 3. 旧请求结束时不能清除新请求的加载状态
      if (current === requestId) {
        stopLoading()
      }
    }
  }

  /** 停止编辑后再预览，连续输入只发最后一次 */
  const schedule = useDebounceFn(run, PREVIEW_DEBOUNCE_MS)

  /** 清除结果，重新打开抽屉时使用 */
  function clear() {
    requestId += 1
    result.value = null
    error.value = ''
    stopLoading()
  }

  return {
    loading,
    result,
    error,
    run,
    schedule,
    clear,
  }
}

export type UseMessageTemplatePreviewReturn = ReturnType<typeof useMessageTemplatePreview>

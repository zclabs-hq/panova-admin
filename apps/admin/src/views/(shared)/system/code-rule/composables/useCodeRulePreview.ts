import type { CodeRulePreviewParams, CodeRulePreviewResult } from '@panova/framework/service/api'
import { fetchCodeRulePreview } from '@panova/framework/service/api'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { shallowRef } from 'vue'

/**
 * 规则预览，点击按钮时提交当前表单值，结果仅供查看，不影响保存
 *
 * @returns 预览结果、请求中状态，以及发起和清空预览的方法
 */
export function useCodeRulePreview() {
  /** 预览请求中，防重复点击 */
  const { state: pending, setTrue: startPreview, setFalse: stopPreview } = useBoolean()

  /** 最近一次预览结果，没有预览过为空 */
  const result = shallowRef<Nullable<CodeRulePreviewResult>>(null)

  /**
   * 提交表单值生成预览，请求失败时弹出错误提示
   *
   * @param params 预览参数
   */
  async function run(params: CodeRulePreviewParams) {
    startPreview()
    try {
      result.value = await fetchCodeRulePreview(params)
    }
    finally {
      stopPreview()
    }
  }

  /** 清空上一次预览结果 */
  function reset() {
    result.value = null
  }

  return { result, pending, run, reset }
}

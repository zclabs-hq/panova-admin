import type { ReceiverRuleDraft } from '@panova/framework/mechanisms/receiver-rule'
import type { MessageReceiverPreviewResult } from '@panova/framework/service/api'
import type { ScenePreviewSample } from '../shared/scene-form'
import { fetchMessageScenePreview } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref, shallowRef } from 'vue'
import { useReceiverRulesSchema, useScenePreviewSampleSchema } from '../form/schema'
import { toRuleParams } from '../shared/scene-form'

/**
 * 接收人预览：用编辑中的规则和模拟数据计算接收人，不保存也不发送
 *
 * @returns 弹窗开关、模拟数据、校验错误、预览结果和发起预览的方法
 */
export function useMessageScenePreview() {
  /** 预览弹窗开关 */
  const { state: open, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

  /** 预览请求中，防重复点击 */
  const { state: pending, setTrue: startPreview, setFalse: stopPreview } = useBoolean()

  /** 模拟数据，弹窗内编辑 */
  const sample = ref<ScenePreviewSample>({ related: {}, contacts: {} })

  /** 最近一次预览结果 */
  const result = shallowRef<Nullable<MessageReceiverPreviewResult>>(null)

  /** 点过预览后才显示模拟数据的格式错误，之后随输入实时更新 */
  const { state: validated, setTrue: startValidate, setFalse: resetValidate } = useBoolean()

  /** 模拟数据校验 */
  const sampleSchema = useScenePreviewSampleSchema()

  /** 规则参数校验，与保存场景时一致 */
  const rulesSchema = useReceiverRulesSchema()

  /** 模拟数据的格式错误，键为 `联系人编码.email` 或 `联系人编码.phone` */
  const sampleErrors = computed<Record<string, string>>(() => {
    if (!validated.value)
      return {}

    const errors: Record<string, string> = {}

    sampleSchema.value.safeParse(sample.value).error?.issues.forEach((issue) => {
      // 去掉开头 contacts 后的字段路径
      const key = issue.path.slice(1).join('.')

      errors[key] ??= issue.message
    })
    return errors
  })

  /** 打开弹窗前清空上一次的模拟数据和结果 */
  function handleOpenDialog() {
    sample.value = { related: {}, contacts: {} }
    result.value = null
    resetValidate()
    showDialog()
  }

  /**
   * 按编辑中的规则预览接收人；规则不完整或模拟地址格式不对时先提示，不发请求
   *
   * @param sceneCode 场景编码
   * @param rules 编辑中的规则
   */
  async function handleSubmit(sceneCode: string, rules: ReceiverRuleDraft[]) {
    // 1. 校验规则和模拟地址，错误先在当前表单中展示
    const rulesResult = rulesSchema.value.safeParse(rules)

    startValidate()
    if (!rulesResult.success) {
      toast.error(rulesResult.error.issues[0]?.message ?? '')
      return
    }
    if (Object.keys(sampleErrors.value).length > 0)
      return

    // 2. 将规则和模拟数据交给后端计算，仅更新预览结果
    startPreview()
    try {
      result.value = await fetchMessageScenePreview({
        sceneCode,
        ...sample.value,
        receiverRules: rules.map(toRuleParams),
      })
    }
    finally {
      stopPreview()
    }
  }

  return {
    open,
    handleCloseDialog: hideDialog,
    pending,
    sample,
    sampleErrors,
    result,
    handleOpenDialog,
    handleSubmit,
  }
}

export type UseMessageScenePreviewReturn = ReturnType<typeof useMessageScenePreview>

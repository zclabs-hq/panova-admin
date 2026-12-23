import type { ReceiverRuleDraft } from '@panova/framework/mechanisms/receiver-rule'
import { MESSAGE_CHANNEL } from '@panova/framework/enums'
import { isMessageAddress } from '@panova/framework/lib/message-address'
import { findRuleIssue, RULE_LEVEL_MAX } from '@panova/framework/mechanisms/receiver-rule'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'
import { SCENE_NAME_MAX, SCENE_REMARK_MAX, SCENE_TEMPLATE_MAX, sceneFormSchema, scenePreviewSampleSchema } from '../shared/scene-form'

/** 场景表单的字段结构，校验在这些字段上追加 */
const { shape } = sceneFormSchema

/**
 * 接收人规则的校验：逐条检查参数是否填写完整，错误挂在整个列表上并在文案中带规则序号；引用是否有效交给后端
 *
 * @returns 规则列表的响应式校验 schema
 */
export function useReceiverRulesSchema() {
  const { t } = useI18n()

  /** 规则列表的响应式校验规则 */
  return computed(() => z.array(z.custom<ReceiverRuleDraft>()).superRefine((rules, ctx) => {
    rules.forEach((rule, index) => {
      const issue = findRuleIssue(rule)

      if (issue) {
        ctx.addIssue({
          code: 'custom',
          message: t(`page.system.messageScene.rule.error.${issue}`, { position: index + 1, max: RULE_LEVEL_MAX }),
        })
      }
    })
  }))
}

/**
 * 场景表单校验：必填、长度、短信账号、关联模板数和接收人规则参数；引用、已保存地址和模板能否关联交给后端
 *
 * @returns 场景表单的响应式校验 schema
 */
export function useMessageSceneFormSchema() {
  const { t } = useI18n()

  /** 接收人规则校验 */
  const rulesSchema = useReceiverRulesSchema()

  /** 场景表单的响应式校验规则 */
  return computed(() => sceneFormSchema.extend({
    name: shape.name.trim().min(1, t('form.required')).max(SCENE_NAME_MAX, t('form.maxLength', {
      label: t('page.system.messageScene.form.name'),
      max: SCENE_NAME_MAX,
    })),
    channels: shape.channels
      .refine(rows => rows.every(row => row.channel !== MESSAGE_CHANNEL.SMS || (row.channelCode ?? '').length > 0), t('page.system.messageScene.form.smsAccountRequired')),
    receiverRules: rulesSchema.value,
    templateCodes: shape.templateCodes
      .refine(codes => codes == null || codes.length <= SCENE_TEMPLATE_MAX, t('page.system.messageScene.template.tooMany', { max: SCENE_TEMPLATE_MAX })),
    remark: shape.remark.max(SCENE_REMARK_MAX, t('form.maxLength', {
      label: t('fields.remark'),
      max: SCENE_REMARK_MAX,
    })),
  }))
}

/**
 * 预览模拟数据的校验：外部联系人的邮箱和手机号选填，填写时检查格式
 *
 * @returns 模拟数据的响应式校验 schema
 */
export function useScenePreviewSampleSchema() {
  const { t } = useI18n()

  /** 模拟数据的响应式校验规则 */
  return computed(() => scenePreviewSampleSchema.extend({
    contacts: z.record(z.string(), z.object({
      name: z.string().optional(),
      email: z.string().optional().refine(v => v == null || isMessageAddress(MESSAGE_CHANNEL.EMAIL, v), t('page.system.messageScene.rule.emailInvalid')),
      phone: z.string().optional().refine(v => v == null || isMessageAddress(MESSAGE_CHANNEL.SMS, v), t('page.system.messageScene.rule.phoneInvalid')),
    })),
  }))
}

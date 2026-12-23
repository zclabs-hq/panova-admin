import type { ManualSendForm } from '../shared/manual-form'
import { MESSAGE_CHANNEL, SMS_PROVIDER_FIELD_MAX } from '@panova/framework/enums'
import { isBlankRichText } from '@panova/rich-text'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useReceiverRulesSchema } from '../../scene'
import { MANUAL_SMS_PARAMS_MAX, MANUAL_TITLE_MAX, manualSendFormSchema } from '../shared/manual-form'

/** 表单字段结构，校验在这些字段上追加 */
const { shape } = manualSendFormSchema

/** 勾选短信时必须填写的字段 */
const SMS_REQUIRED_FIELDS: Array<keyof Pick<ManualSendForm, 'smsChannelCode' | 'smsTemplateCode' | 'smsSignName'>> = ['smsChannelCode', 'smsTemplateCode', 'smsSignName']

/**
 * 手动发送表单校验，只检查必填和长度；渠道可用性、引用和地址交给后端
 *
 * @returns 手动发送表单的响应式校验 schema
 */
export function useMessageManualSendSchema() {
  const { t } = useI18n()

  /** 接收范围规则的参数校验，与场景共用 */
  const rulesSchema = useReceiverRulesSchema()

  /** 手动发送表单的响应式校验规则 */
  return computed(() => manualSendFormSchema.extend({
    title: shape.title.trim().min(1, t('form.required')).max(MANUAL_TITLE_MAX, t('form.maxLength', {
      label: t('page.system.messageRecord.manual.field.title'),
      max: MANUAL_TITLE_MAX,
    })),
    content: shape.content.refine(value => !isBlankRichText(value), t('form.required')),
    channels: shape.channels.min(1, t('page.system.messageTemplate.test.channelRequired')),
    receiverRules: rulesSchema.value.min(1, t('page.system.messageRecord.manual.ruleRequired')),
    smsTemplateCode: shape.smsTemplateCode.max(SMS_PROVIDER_FIELD_MAX, t('form.maxLength', {
      label: t('page.system.messageTemplate.field.providerTemplateCode'),
      max: SMS_PROVIDER_FIELD_MAX,
    })),
    smsSignName: shape.smsSignName.max(SMS_PROVIDER_FIELD_MAX, t('form.maxLength', {
      label: t('page.system.messageTemplate.field.signName'),
      max: SMS_PROVIDER_FIELD_MAX,
    })),
    smsParams: shape.smsParams.max(MANUAL_SMS_PARAMS_MAX, t('page.system.messageRecord.manual.sms.paramsTooMany', { max: MANUAL_SMS_PARAMS_MAX })),
  }).superRefine((value, ctx) => {
    if (!value.channels.includes(MESSAGE_CHANNEL.SMS)) {
      return
    }
    for (const key of SMS_REQUIRED_FIELDS) {
      if (value[key].trim() === '') {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: t('form.required'),
        })
      }
    }
    if (value.smsParams.some(param => param.name.trim() === '' && param.value.trim() !== '')) {
      ctx.addIssue({
        code: 'custom',
        path: ['smsParams'],
        message: t('page.system.messageRecord.manual.sms.paramNameRequired'),
      })
    }
  }))
}

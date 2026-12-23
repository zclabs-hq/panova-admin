import type { ReceiverRuleDraft } from '@panova/framework/mechanisms/receiver-rule'
import type { MessageManualSendParams } from '@panova/framework/service/api'
import { MESSAGE_CHANNEL, MESSAGE_CHANNELS } from '@panova/framework/enums'
import { toOptionalInstantString } from '@panova/framework/lib/dayjs'
import { z } from 'zod'
import { toRuleParams } from '../../scene'

// 手动发送表单与接口参数之间的转换，纯函数，不含响应式

/** 短信模板参数最多行数，与后端 SysMessageManualSendDTO.Sms 一致 */
export const MANUAL_SMS_PARAMS_MAX = 20

/** 手动发送的标题字数上限，表单校验和输入框共用 */
export const MANUAL_TITLE_MAX = 100

/** 短信模板参数的一行 */
const manualSmsParamSchema = z.object({
  name: z.string(),
  value: z.string(),
})

/** 短信模板参数的一行 */
export type ManualSmsParam = z.infer<typeof manualSmsParamSchema>

/** 手动发送表单的字段结构，校验文案在 form/schema.ts 中补充 */
export const manualSendFormSchema = z.object({
  title: z.string(),
  /** 富文本 HTML */
  content: z.string(),
  channels: z.array(z.enum(MESSAGE_CHANNEL)),
  receiverRules: z.array(z.custom<ReceiverRuleDraft>()),
  /** 预约时间，本地日期时间文本；空字符串表示立即发送 */
  sendAt: z.string(),
  /** 短信账号编码 */
  smsChannelCode: z.string(),
  /** 服务商审核模板编号 */
  smsTemplateCode: z.string(),
  /** 短信签名 */
  smsSignName: z.string(),
  /** 短信模板参数 */
  smsParams: z.array(manualSmsParamSchema),
})

/** 手动发送表单 */
export type ManualSendForm = z.infer<typeof manualSendFormSchema>

/**
 * 新表单：默认勾选站内信，短信账号默认取场景绑定的账号
 *
 * @param channels 可以勾选的渠道
 * @param smsChannelCode 推荐的短信账号
 * @returns 表单初始值
 */
export function emptyManualForm(channels: MESSAGE_CHANNEL[] = [], smsChannelCode = ''): ManualSendForm {
  return {
    title: '',
    content: '',
    channels: channels.includes(MESSAGE_CHANNEL.IN_APP)
      ? [MESSAGE_CHANNEL.IN_APP]
      : channels.slice(0, 1),
    receiverRules: [],
    sendAt: '',
    smsChannelCode,
    smsTemplateCode: '',
    smsSignName: '',
    smsParams: [],
  }
}

/**
 * 表单转为提交参数，渠道按固定顺序提交，预约时间转为带时区的时间点
 *
 * @param form 表单值
 * @returns 提交参数
 */
export function toManualSendParams(form: ManualSendForm): MessageManualSendParams {
  return {
    title: form.title.trim(),
    content: form.content,
    channels: MESSAGE_CHANNELS.filter(channel => form.channels.includes(channel)),
    receiverRules: form.receiverRules.map(toRuleParams),
    sendAt: toOptionalInstantString(form.sendAt),
    sms: form.channels.includes(MESSAGE_CHANNEL.SMS)
      ? {
          channelCode: form.smsChannelCode,
          templateCode: form.smsTemplateCode.trim(),
          signName: form.smsSignName.trim(),
          params: Object.fromEntries(form.smsParams
            .filter(param => param.name.trim() !== '')
            .map(param => [
              param.name.trim(),
              param.value,
            ])),
        }
      : undefined,
  }
}

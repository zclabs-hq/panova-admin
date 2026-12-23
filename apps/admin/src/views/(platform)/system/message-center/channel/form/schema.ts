import type { MessageChannelDriverFieldResult, MessageChannelDriverResult, MessageChannelResult } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import { MESSAGE_CHANNEL_FIELD_TYPE } from '@panova/framework/enums'
import { computed, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { collectVisibleDriverFieldKeys, messageChannelFormSchema } from '../shared'

/** 渠道账号表单的字段结构，校验在这些字段上追加 */
const { shape } = messageChannelFormSchema

/** 账号编码的格式，与后端校验一致 */
const CHANNEL_CODE_PATTERN = /^[\w-]{1,64}$/

/** 每分钟发送上限的范围，与后端校验一致 */
const RATE_LIMIT_MAX = 100000

/** 渠道账号表单校验的选项 */
export interface MessageChannelSchemaOptions {
  /** 已安装的驱动 */
  drivers: MaybeRefOrGetter<MessageChannelDriverResult[]>
  /** 编辑中的账号，新建时为 null；已保存的必填密钥可以留空 */
  row: MaybeRefOrGetter<Nullable<MessageChannelResult>>
  /** 复用表单的字段名称，避免报错显示配置键 */
  fieldLabel: (provider: string, field: MessageChannelDriverFieldResult) => string
}

/**
 * 渠道账号表单校验：基本字段必填，驱动配置项按所选驱动的字段描述校验
 *
 * @param options 驱动列表和编辑中的账号
 * @returns 渠道账号表单的完整校验规则
 */
export function useMessageChannelFormSchemas(options: MessageChannelSchemaOptions) {
  const { t } = useI18n()

  /** 新建与编辑共用的规则；驱动和编辑中的账号在校验时读取，表单只需创建一次 */
  const messageChannelSchema = computed(() =>
    messageChannelFormSchema.extend({
      code: shape.code.trim().regex(CHANNEL_CODE_PATTERN, {
        error: issue => issue.input === ''
          ? t('fields.inputPlaceholder', {
              label: t('page.system.messageChannel.code'),
            })
          : t('page.system.messageChannel.codeInvalid'),
      }),
      name: shape.name.trim().min(1, t('fields.inputPlaceholder', {
        label: t('fields.name'),
      })).max(64, t('form.maxLength', {
        label: t('fields.name'),
        max: 64,
      })),
      provider: shape.provider.trim().min(1, t('fields.selectPlaceholder', {
        label: t('page.system.messageChannel.provider'),
      })),
      rateLimit: shape.rateLimit.trim().refine(
        value => value === '' || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= RATE_LIMIT_MAX),
        t('page.system.messageChannel.rateLimitInvalid', { max: RATE_LIMIT_MAX }),
      ),
      remark: shape.remark.max(256, t('form.maxLength', {
        label: t('fields.remark'),
        max: 256,
      })),
    }).superRefine((value, ctx) => {
      // 1. 定位当前编辑记录与所选驱动，计算当前可见的驱动配置项
      const row = toValue(options.row)

      const driver = toValue(options.drivers).find(item => item.provider === value.provider)

      const visibleKeys = collectVisibleDriverFieldKeys(driver?.fields ?? [], value.config)

      for (const field of driver?.fields ?? []) {
        // 2. 跳过隐藏字段，判断已保存密钥是否继续沿用原值
        if (!visibleKeys.has(field.key)) {
          continue
        }

        // 已保存且未勾选清除的密钥，留空即保持原值
        const keepsSecret = field.secret
          && (row?.secretKeys.includes(field.key) ?? false)
          && !value.clearedSecrets.includes(field.key)

        const input = (value.config[field.key] ?? '').trim()

        // 3. 校验必填项与数字类型配置项
        if (field.required && !keepsSecret && input === '') {
          ctx.addIssue({
            code: 'custom',
            path: ['config', field.key],
            message: t('form.fieldRequired', {
              label: options.fieldLabel(value.provider, field),
            }),
          })
        }
        else if (field.type === MESSAGE_CHANNEL_FIELD_TYPE.NUMBER && input !== '' && !/^\d+$/.test(input)) {
          ctx.addIssue({
            code: 'custom',
            path: ['config', field.key],
            message: t('page.system.messageChannel.numberInvalid', {
              label: options.fieldLabel(value.provider, field),
            }),
          })
        }
      }
    }),
  )

  return { messageChannelSchema }
}

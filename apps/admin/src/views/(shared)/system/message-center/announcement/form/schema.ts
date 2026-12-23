import { ANNOUNCEMENT_TARGET_TENANT_MODE, RECEIVER_RULE_MODE } from '@panova/framework/enums'
import { isBlankRichText } from '@panova/rich-text'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useReceiverRulesSchema } from '../../scene'
import { ANNOUNCEMENT_ATTACHMENT_MAX, ANNOUNCEMENT_SUMMARY_MAX, ANNOUNCEMENT_TITLE_MAX, announcementFormSchema, NO_TARGET } from '../shared/announcement-form'

/** 公告表单的字段结构，校验在这些字段上追加 */
const { shape } = announcementFormSchema

/**
 * 公告表单校验，只检查必填、长度和明显的组合问题；引用、渠道和时间先后交给后端
 *
 * @returns 公告表单的响应式校验 schema
 */
export function useAnnouncementSchema() {
  const { t } = useI18n()

  /** 发布范围规则的参数校验，与场景共用 */
  const rulesSchema = useReceiverRulesSchema()

  /** 公告表单的响应式校验规则 */
  return computed(() => announcementFormSchema.extend({
    title: shape.title.trim().min(1, t('form.required')).max(ANNOUNCEMENT_TITLE_MAX, t('form.maxLength', {
      label: t('page.system.announcement.field.title'),
      max: ANNOUNCEMENT_TITLE_MAX,
    })),
    summary: shape.summary.max(ANNOUNCEMENT_SUMMARY_MAX, t('form.maxLength', {
      label: t('page.system.announcement.field.summary'),
      max: ANNOUNCEMENT_SUMMARY_MAX,
    })),
    content: shape.content.refine(value => !isBlankRichText(value), t('form.required')),
    attachments: shape.attachments
      .max(ANNOUNCEMENT_ATTACHMENT_MAX, t('page.system.announcement.validation.attachmentsTooMany', { max: ANNOUNCEMENT_ATTACHMENT_MAX }))
      .refine(items => items.every(item => item.available), t('page.system.announcement.validation.attachmentUnavailable')),
    receiverScope: rulesSchema.value,
  }).superRefine((value, ctx) => {
    const hasInclude = value.receiverScope.some(rule => rule.mode === RECEIVER_RULE_MODE.INCLUDE)

    if (!hasInclude && value.targetTenantMode === NO_TARGET) {
      ctx.addIssue({
        code: 'custom',
        path: ['receiverScope'],
        message: t('page.system.announcement.validation.scopeRequired'),
      })
    }
    if (value.targetTenantMode === ANNOUNCEMENT_TARGET_TENANT_MODE.SPECIFIED && value.targetTenantIds.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetTenantIds'],
        message: t('form.required'),
      })
    }
  }))
}

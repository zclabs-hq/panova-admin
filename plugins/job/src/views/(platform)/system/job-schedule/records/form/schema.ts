import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_LOG_CLEAR_STRATEGY } from '#/enums'
import { jobLogClearFormSchema } from '../shared'

/** 清理日志表单的字段结构，校验在这些字段上追加 */
const { shape } = jobLogClearFormSchema

/** 清理分组和范围必选，任务 ID 的 0 表示分组内全部任务 */
export function useJobLogClearSchema() {
  const { t } = useI18n()

  return computed(() => jobLogClearFormSchema.extend({
    jobGroup: shape.jobGroup.int(t('form.invalid')).positive(t('form.required')),
    jobId: shape.jobId.int(t('form.invalid')).min(0, t('form.invalid')),
    type: shape.type.int(t('form.invalid')).min(JOB_LOG_CLEAR_STRATEGY.OLDER_THAN_ONE_MONTH, t('form.invalid')).max(JOB_LOG_CLEAR_STRATEGY.ALL, t('form.invalid')),
  }))
}

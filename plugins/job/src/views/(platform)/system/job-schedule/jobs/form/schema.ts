import type { MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_GLUE_TYPE, JOB_SCHEDULE_TYPE } from '#/enums'
import { isJobIntervalValid, jobTaskFormSchema } from '../shared'

/** 任务配置表单的字段结构，校验在这些字段上追加 */
const { shape } = jobTaskFormSchema

interface JobFormSchemaOptions {
  /** 编辑已有任务时保留原有运行模式，新建任务仅允许 BEAN 模式 */
  isEdit: MaybeRefOrGetter<boolean>
}

/**
 * 任务配置的响应式整表校验，错误归到对应字段
 * Cron 语义、子任务归属等仍由后端按原生规则校验
 * @param options 当前是否编辑已有任务
 */
export function useJobFormSchema(options: JobFormSchemaOptions) {
  const { t } = useI18n()

  return computed(() => jobTaskFormSchema.extend({
    jobGroup: shape.jobGroup.int().positive(t('form.required')),
    name: shape.name.trim().min(1, t('form.required')),
    author: shape.author.trim().min(1, t('form.required')),
    executorTimeout: shape.executorTimeout.int().min(0, t('form.invalid')),
    executorFailRetryCount: shape.executorFailRetryCount.int().min(0, t('form.invalid')),
  }).superRefine((value, ctx) => {
    if (value.scheduleType !== JOB_SCHEDULE_TYPE.NONE && !value.scheduleConf.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['scheduleConf'],
        message: t('form.required'),
      })
    }
    else if (value.scheduleType === JOB_SCHEDULE_TYPE.FIX_RATE && !isJobIntervalValid(value.scheduleConf)) {
      ctx.addIssue({
        code: 'custom',
        path: ['scheduleConf'],
        message: t('page.job.intervalInvalid'),
      })
    }
    if (value.glueType === JOB_GLUE_TYPE.BEAN && !value.executorHandler.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['executorHandler'],
        message: t('form.required'),
      })
    }
    if (!toValue(options.isEdit) && value.glueType !== JOB_GLUE_TYPE.BEAN) {
      ctx.addIssue({
        code: 'custom',
        path: ['glueType'],
        message: t('page.job.beanOnlyHint'),
      })
    }
  }))
}

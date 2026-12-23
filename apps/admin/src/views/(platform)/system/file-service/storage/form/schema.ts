import type { FileStorageConfigResult, FileStorageDriverFieldResult, FileStorageDriverResult } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { fileStorageFormSchema } from '../shared'

/** 存储配置表单的字段结构，校验在这些字段上追加 */
const { shape } = fileStorageFormSchema

/** 存储标识的格式，与后端校验一致 */
const STORAGE_CODE_PATTERN = /^[\w-]{1,64}$/

/** 存储配置表单校验的选项 */
export interface FileStorageSchemaOptions {
  /** 已启用的驱动 */
  drivers: MaybeRefOrGetter<FileStorageDriverResult[]>
  /** 编辑中的存储配置，新建时为 null；已填写的必填密钥可以留空 */
  row: MaybeRefOrGetter<Nullable<FileStorageConfigResult>>
  /** 复用表单的字段名称，避免报错显示配置键 */
  fieldLabel: (provider: string, field: FileStorageDriverFieldResult) => string
}

/**
 * 存储配置表单校验：基本字段必填，驱动配置项按所选驱动的字段描述校验
 *
 * @param options 驱动列表和编辑中的配置
 * @returns 存储配置表单的完整校验规则
 */
export function useFileStorageFormSchemas(options: FileStorageSchemaOptions) {
  const { t } = useI18n()

  /** 新建与编辑共用的规则；驱动和编辑中的配置在校验时读取，表单只需创建一次 */
  const fileStorageSchema = computed(() =>
    fileStorageFormSchema.extend({
      code: shape.code.trim().regex(STORAGE_CODE_PATTERN, {
        error: issue => issue.input === ''
          ? t('fields.inputPlaceholder', {
              label: t('fileStorage.code'),
            })
          : t('fileStorage.codeInvalid'),
      }),
      name: shape.name.trim().min(1, t('fields.inputPlaceholder', {
        label: t('fields.name'),
      })).max(64, t('form.maxLength', {
        label: t('fields.name'),
        max: 64,
      })),
      provider: shape.provider.trim().min(1, t('fields.selectPlaceholder', {
        label: t('fileStorage.provider'),
      })),
      remark: shape.remark.max(256, t('form.maxLength', {
        label: t('fields.remark'),
        max: 256,
      })),
    }).superRefine((value, ctx) => {
      const row = toValue(options.row)

      const driver = toValue(options.drivers).find(item => item.provider === value.provider)

      for (const field of driver?.fields ?? []) {
        // 已保存且未清除的密钥，留空即保持原值
        const keepsSecret = field.secret
          && (row?.secretKeys.includes(field.key) ?? false)
          && !value.clearedSecrets.includes(field.key)

        if (field.required && !keepsSecret && (value.config[field.key] ?? '').trim() === '') {
          ctx.addIssue({
            code: 'custom',
            path: ['config', field.key],
            message: t('form.fieldRequired', {
              label: options.fieldLabel(value.provider, field),
            }),
          })
        }
      }
    }),
  )

  return { fileStorageSchema }
}

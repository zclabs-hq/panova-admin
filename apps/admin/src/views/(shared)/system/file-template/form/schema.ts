import type { FileTemplateImportPurposeResult } from '@panova/framework/service/api'
import type { ComputedRef, Ref } from 'vue'
import { FILE_FORMAT } from '@panova/framework/enums'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  datasetTemplateFormSchema,
  documentTemplateFormSchema,
  hasTabularImportFormat,
  importTemplateFormSchema,
  MAX_HEAD_ROW_NUMBER,
  MAX_IMPORT_FILE_MB,
  TEMPLATE_BANDS,
} from '../shared'
import { parseTemplateCss } from '../shared/template-css'

/** 导入模板字段结构 */
const importShape = importTemplateFormSchema.shape

/** 单据模板字段结构 */
const documentShape = documentTemplateFormSchema.shape

/** 数据模板字段结构 */
const datasetShape = datasetTemplateFormSchema.shape

/**
 * 按导入用途限制文件数，单文件上限可设为 1 至 50 MiB，表格文件还须填写行数上限和表头行号
 *
 * @param selectedPurpose 当前选中的导入用途配置
 * @returns 导入模板校验 schema
 */
export function useImportTemplateFormSchema(selectedPurpose: ComputedRef<Nullable<FileTemplateImportPurposeResult>> | Ref<Nullable<FileTemplateImportPurposeResult>>) {
  const { t } = useI18n()

  return computed(() => importTemplateFormSchema.extend({
    business: importShape.business.min(1, t('form.required')),
    purpose: importShape.purpose.min(1, t('form.required')),
    code: importShape.code.trim().min(1, t('form.required')),
    name: importShape.name.trim().min(1, t('form.required')),
  }).superRefine((value, context) => {
    if (value.allowedFormats.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['allowedFormats'],
        message: t('form.required'),
      })
    }

    const purpose = selectedPurpose.value

    if (purpose?.maxFiles != null && value.unlimitedFiles) {
      context.addIssue({
        code: 'custom',
        path: ['maxFiles'],
        message: t('page.system.fileTemplate.form.maxFilesPurposeCap', { max: purpose.maxFiles }),
      })
    }
    else if (!value.unlimitedFiles) {
      const cap = purpose?.maxFiles ?? null

      if (!Number.isInteger(value.maxFiles) || value.maxFiles < 1 || (cap != null && value.maxFiles > cap)) {
        context.addIssue({
          code: 'custom',
          path: ['maxFiles'],
          message: cap != null
            ? t('page.system.fileTemplate.form.maxFilesPurposeCap', { max: cap })
            : t('page.system.fileTemplate.form.maxFilesPositive'),
        })
      }
    }

    if (!Number.isInteger(value.maxFileMb) || value.maxFileMb < 1 || value.maxFileMb > MAX_IMPORT_FILE_MB) {
      context.addIssue({
        code: 'custom',
        path: ['maxFileMb'],
        message: t('page.system.fileTemplate.form.maxFileMbRange', { max: MAX_IMPORT_FILE_MB }),
      })
    }

    if (hasTabularImportFormat(value.allowedFormats)) {
      if (value.maxRows == null || !Number.isInteger(value.maxRows) || value.maxRows < 1) {
        context.addIssue({
          code: 'custom',
          path: ['maxRows'],
          message: t('page.system.fileTemplate.form.maxRowsRequired'),
        })
      }
      if (!Number.isInteger(value.headerRow) || value.headerRow < 1 || value.headerRow > MAX_HEAD_ROW_NUMBER) {
        context.addIssue({
          code: 'custom',
          path: ['headerRow'],
          message: t('page.system.fileTemplate.form.headRowRange', { max: MAX_HEAD_ROW_NUMBER }),
        })
      }
    }
  }))
}

/**
 * 按单据格式校验内容，Excel 和 Word 需要文件，HTML 检查正文、页眉页脚和样式，PDF 需要源格式
 *
 * @returns 单据模板校验 schema
 */
export function useDocumentTemplateFormSchema() {
  const { t } = useI18n()

  return computed(() => documentTemplateFormSchema.extend({
    business: documentShape.business.min(1, t('form.required')),
    code: documentShape.code.trim().min(1, t('form.required')),
    locale: documentShape.locale.min(1, t('form.required')),
    name: documentShape.name.trim().min(1, t('form.required')),
  }).superRefine((value, context) => {
    const uploaded = value.fileFormat === FILE_FORMAT.XLSX || value.fileFormat === FILE_FORMAT.DOCX

    if (uploaded && !value.fileId) {
      context.addIssue({
        code: 'custom',
        path: ['fileId'],
        message: t('page.system.fileTemplate.form.fileRequired'),
      })
    }

    if (value.fileFormat === FILE_FORMAT.HTML) {
      for (const band of TEMPLATE_BANDS) {
        if (value[band].mode === 'custom' && !value[band].html.trim()) {
          context.addIssue({
            code: 'custom',
            path: [band, 'html'],
            message: t('form.required'),
          })
        }
      }

      if (!value.html.trim()) {
        context.addIssue({
          code: 'custom',
          path: ['html'],
          message: t('form.required'),
        })
      }

      if (parseTemplateCss(value.customCss) === null) {
        context.addIssue({
          code: 'custom',
          path: ['customCss'],
          message: t('page.system.fileTemplate.editor.cssInvalid'),
        })
      }
    }

    if (value.fileFormat === FILE_FORMAT.PDF && !value.source) {
      context.addIssue({
        code: 'custom',
        path: ['source'],
        message: t('form.required'),
      })
    }
  }))
}

/**
 * 数据模板至少要识别出一列，业务提供时间字段时须选一项，填写的最大跨度须为正整数
 *
 * @param requireTimeField 当前业务是否定义了时间字段
 * @returns 数据模板校验 schema
 */
export function useDatasetTemplateFormSchema(requireTimeField: ComputedRef<boolean> | Ref<boolean>) {
  const { t } = useI18n()

  return computed(() => datasetTemplateFormSchema.extend({
    business: datasetShape.business.min(1, t('form.required')),
    code: datasetShape.code.trim().min(1, t('form.required')),
    locale: datasetShape.locale.min(1, t('form.required')),
    name: datasetShape.name.trim().min(1, t('form.required')),
  }).superRefine((value, context) => {
    if (!value.fileId || !value.fileFormat) {
      context.addIssue({
        code: 'custom',
        path: ['fileId'],
        message: t('page.system.fileTemplate.form.fileRequired'),
      })
    }
    if (value.fileId && value.columns.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['columns'],
        message: t('page.system.fileTemplate.form.datasetColumnsRequired'),
      })
    }
    if (requireTimeField.value && !value.timeField) {
      context.addIssue({
        code: 'custom',
        path: ['timeField'],
        message: t('form.required'),
      })
    }
    if (value.maxSpanDays != null && (!Number.isInteger(value.maxSpanDays) || value.maxSpanDays < 1)) {
      context.addIssue({
        code: 'custom',
        path: ['maxSpanDays'],
        message: t('page.system.fileTemplate.form.maxSpanDaysPositive'),
      })
    }
  }))
}

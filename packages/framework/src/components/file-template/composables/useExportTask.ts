import type { FileFormat } from '@panova/framework/enums'
import { STORAGE_KEY } from '@panova/framework/constants'
import { FILE_FORMAT } from '@panova/framework/enums'
import { storage } from '@panova/framework/lib/storage'
import { useSystemSettingStore } from '@panova/framework/stores/system-setting'
import { toast } from '@panova/ui/lib/toast'
import { isEnumValue } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFileTemplateTask } from './useFileTemplateTask'

/** 单次导出单据数的默认上限，与后端 ExcelSetting 一致 */
const DEFAULT_MAX_EXPORT_DOCUMENTS = 10_000

/** 本地偏好最多保存的模板格式记录数 */
const MAX_PREFERRED_FORMAT_ENTRIES = 200

/**
 * 生成模板常用格式的本地存储键
 *
 * @param businessModule 业务模块
 * @param businessType 业务类型
 * @param templateCode 模板编码
 * @param userId 当前登录用户 ID
 * @returns 复合存储键
 */
function formatPreferenceKey(
  businessModule: string,
  businessType: string,
  templateCode: string,
  userId?: Nullable<string>,
): string {
  return userId
    ? `${userId}:${businessModule}:${businessType}:${templateCode}`
    : `${businessModule}:${businessType}:${templateCode}`
}

/**
 * 读取上次导出该模板时选择的格式
 *
 * @param businessModule 业务模块
 * @param businessType 业务类型
 * @param templateCode 模板编码
 * @param userId 当前登录用户 ID
 * @returns 上次保存的有效格式；未记录或无效时返回 null
 */
export function readPreferredExportFormat(
  businessModule: string,
  businessType: string,
  templateCode: string,
  userId?: Nullable<string>,
): Nullable<FileFormat> {
  const stored = storage.local.get(STORAGE_KEY.EXPORT_PREFERRED_FORMATS)

  const key = formatPreferenceKey(businessModule, businessType, templateCode, userId)

  const candidate = stored[key]

  return isEnumValue(FILE_FORMAT, candidate)
    ? candidate
    : null
}

/**
 * 在本地保存本次导出所选的格式
 *
 * @param businessModule 业务模块
 * @param businessType 业务类型
 * @param templateCode 模板编码
 * @param format 本次导出的格式
 * @param userId 当前登录用户 ID
 */
export function savePreferredExportFormat(
  businessModule: string,
  businessType: string,
  templateCode: string,
  format: FileFormat,
  userId?: Nullable<string>,
): void {
  const stored = storage.local.get(STORAGE_KEY.EXPORT_PREFERRED_FORMATS)

  const key = formatPreferenceKey(businessModule, businessType, templateCode, userId)

  const entries = Object.entries(stored).filter(([entryKey]) => entryKey !== key)

  entries.push([key, format])

  const trimmed = entries.length > MAX_PREFERRED_FORMAT_ENTRIES
    ? entries.slice(entries.length - MAX_PREFERRED_FORMAT_ENTRIES)
    : entries

  storage.local.set(STORAGE_KEY.EXPORT_PREFERRED_FORMATS, Object.fromEntries(trimmed))
}

/**
 * 提交单据或数据导出任务，完成后在发起导出的页面自动下载
 *
 * @param close 提交成功后关闭当前弹层或弹框
 * @returns 提交状态、单次导出上限和两类导出任务的提交方法
 */
export function useExportTask(close: () => void) {
  const { t } = useI18n()

  const systemSetting = useSystemSettingStore()

  const task = useFileTemplateTask(close)

  /** 当前工作区单次可导出的单据数上限 */
  const maxExportDocuments = computed(() =>
    systemSetting.maxExportDocuments ?? DEFAULT_MAX_EXPORT_DOCUMENTS,
  )

  /**
   * 勾选的单据数量符合要求时提交任务，文件生成后自动下载
   *
   * @param request 提交单据导出任务的回调
   * @param options 勾选单据数量与成功提示文案
   * @param options.count 本次导出勾选的单据数量
   * @param options.message 提交成功后的提示文案
   * @returns true 仅表示勾选数量符合要求，任务仍可能提交失败
   */
  async function submitDocumentExport(
    request: () => Promise<string>,
    options: { count: number, message: string },
  ): Promise<boolean> {
    if (options.count <= 0) {
      return false
    }
    if (options.count > maxExportDocuments.value) {
      toast.error(t('export.tooManyDocuments', { max: maxExportDocuments.value }))
      return false
    }
    await task.submitTask(request, {
      message: options.message,
      autoDownload: true,
    })
    return true
  }

  /**
   * 提交数据导出任务，文件生成后自动下载
   *
   * @param request 提交数据导出任务的回调
   * @param options 成功提示文案配置
   * @param options.message 提交成功后的提示文案
   */
  async function submitDatasetExport(
    request: () => Promise<string>,
    options: { message: string },
  ): Promise<void> {
    await task.submitTask(request, {
      message: options.message,
      autoDownload: true,
    })
  }

  return {
    submitting: task.submitting,
    maxExportDocuments,
    submitDocumentExport,
    submitDatasetExport,
  }
}

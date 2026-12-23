import { fetchMessageEmailLogoUpload } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** 与后端一致的 Logo 格式，前端先拦截明显不符合的文件 */
export const EMAIL_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/gif']

/**
 * 邮件 Logo 上传：上传成功后把文件 ID 交给调用方写入设置草稿，保存设置后才生效
 * @param onUploaded 上传成功后接收文件 ID
 */
export function useMessageEmailLogo(onUploaded: (fileId: Nullable<string>) => void) {
  const { t } = useI18n()

  /** 上传中，期间禁用按钮避免重复提交 */
  const { state: uploading, setTrue: startUpload, setFalse: stopUpload } = useBoolean()

  /** 本次上传的 Logo 本地预览地址；已保存的 Logo 只显示已设置状态 */
  const preview = ref('')

  /** 本次上传的 Logo 文件名 */
  const fileName = ref('')

  /** 释放本地预览地址 */
  function revokePreview() {
    if (preview.value)
      URL.revokeObjectURL(preview.value)
    preview.value = ''
    fileName.value = ''
  }

  /**
   * 上传选中的 Logo；格式不符时提示后不上传
   * @param file 选中的图片
   */
  async function upload(file: File) {
    if (!EMAIL_LOGO_TYPES.includes(file.type)) {
      toast.warning(t('page.system.setting.message.logoType'))
      return
    }
    startUpload()
    try {
      const result = await fetchMessageEmailLogoUpload(file)

      revokePreview()
      preview.value = URL.createObjectURL(file)
      fileName.value = result.originalName
      onUploaded(result.id)
    }
    finally {
      stopUpload()
    }
  }

  /** 清除 Logo，保存设置后邮件不再显示 Logo */
  function clear() {
    revokePreview()
    onUploaded(null)
  }

  onBeforeUnmount(revokePreview)

  return {
    uploading,
    preview,
    fileName,
    upload,
    clear,
  }
}

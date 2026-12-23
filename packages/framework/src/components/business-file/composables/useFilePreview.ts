import type { SystemFileResult } from '@panova/framework/service/api'
import { FILE_TYPE } from '@panova/framework/enums'
import { fetchFileContent } from '@panova/framework/service/api'
import { authRequestRevision } from '@panova/framework/service/auth-request-revision'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { getImageGeometry } from '@panova/utils/image'
import { isCancel } from 'axios'
import { onDeactivated, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/** 图片解码前的原件大小限制 */
const PREVIEW_MAX_BYTES = 30 * 1024 * 1024

/**
 * 判断文件格式能否在线预览
 * @param row 文件
 */
export function canPreviewFile(row: SystemFileResult) {
  return row.fileType === FILE_TYPE.IMAGE || /\.(?:xlsx|docx|html?|pdf)$/i.test(row.originalName)
}

/**
 * 关闭、切换文件或切换身份时取消读取并释放地址
 * @param read 按当前业务权限读取原件
 */
export function useFilePreview(read: (row: SystemFileResult, signal: AbortSignal) => Promise<Blob> = (row, signal) => fetchFileContent(row.id, signal)) {
  const { t } = useI18n()

  /** 预览抽屉是否打开 */
  const { state: open } = useBoolean()

  /** 是否正在读取文件或检查图片尺寸 */
  const { state: loading } = useBoolean()

  /** 正在预览的文件 */
  const file = shallowRef<SystemFileResult | null>(null)

  /** 交给文档渲染器的原件 */
  const content = shallowRef<File | null>(null)

  /** 原图的 Blob 地址 */
  const url = ref('')

  /** 无法预览时的提示 */
  const message = ref('')

  /** 取消当前预览请求 */
  let controller: AbortController | null = null

  /** 取消读取并释放原图地址 */
  function release() {
    controller?.abort()
    controller = null
    if (url.value)
      URL.revokeObjectURL(url.value)
    content.value = null
    url.value = ''
    message.value = ''
    loading.value = false
  }

  /**
   * 读取图片或文档原件，过大的图片提示下载
   * @param row 选中的文件
   */
  async function show(row: SystemFileResult) {
    if (!canPreviewFile(row))
      return

    // 1. 取消上一次预览并释放地址，当前文件使用独立的取消控制器
    release()
    file.value = row
    open.value = true
    loading.value = true

    const request = new AbortController()

    controller = request
    try {
      // 2. 读取前检查图片大小，丢弃已取消的请求结果
      if (row.fileType === FILE_TYPE.IMAGE && row.sizeBytes > PREVIEW_MAX_BYTES) {
        message.value = t('file.largePreview')
        return
      }

      const blob = await read(row, request.signal)

      request.signal.throwIfAborted()

      if (row.fileType !== FILE_TYPE.IMAGE) {
        content.value = new File([blob], row.originalName, { type: blob.type })
        return
      }

      // 3. 检查像素尺寸，通过后才创建图片地址
      const geometry = await getImageGeometry(blob)

      request.signal.throwIfAborted()
      if (!geometry) {
        message.value = t('file.largePreview')
        return
      }
      url.value = URL.createObjectURL(blob)
    }
    catch (error) {
      if (!request.signal.aborted && !isCancel(error)) {
        message.value = t('file.previewFailed')
        toastRequestError(error)
      }
    }
    finally {
      if (controller === request)
        loading.value = false
    }
  }

  /** 关闭预览，释放图片地址和文档对象 */
  function close() {
    open.value = false
    release()
    file.value = null
  }

  watch(authRequestRevision, close, { flush: 'sync' })
  onDeactivated(close)
  onScopeDispose(close)
  return {
    open,
    loading,
    file,
    content,
    url,
    message,
    show,
    close,
  }
}

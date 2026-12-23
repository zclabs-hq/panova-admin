import { useBoolean } from '@panova/utils/composables/useBoolean'
import { toInputString } from '@panova/utils/value'
import { useTimeoutFn } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { toast } from '../lib/toast'

interface ClipboardOptions {
  /** 成功标记保持时间，默认 1500ms */
  copiedDuring?: number
}

interface CopyOptions {
  /** 自定义成功提示文案；不传时使用默认文案 */
  successMessage?: string
  /** 自定义失败提示文案；不传时使用默认文案 */
  errorMessage?: string
  /** 内容为空时的提示文案；不传时使用默认文案 */
  emptyMessage?: string
  /** 是否隐藏操作提示 */
  silent?: boolean
  /** 成功时是否弹出 toast；按钮内联反馈时关闭，空内容和失败仍提示 */
  successToast?: boolean
}

/**
 * 选区复制回退；Reka 弹层的 FocusScope 会把焦点抢回弹层内，
 * 临时 textarea 若挂在 body 上选区会被清掉，所以挂到当前焦点所在的弹层里
 * @param value 需要写入系统剪贴板的文本
 */
function copyBySelection(value: string) {
  // 优先挂载到当前对话框，避免焦点限制阻止复制
  const root = document.activeElement?.closest<HTMLElement>('[role="dialog"]') ?? document.body

  const textarea = document.createElement('textarea')

  textarea.value = value
  textarea.readOnly = true
  textarea.tabIndex = -1
  textarea.className = 'sr-only'
  root.appendChild(textarea)
  textarea.focus({ preventScroll: true })
  textarea.select()

  const copied = document.execCommand('copy')

  textarea.remove()
  return copied
}

/**
 * 优先 writeText；非安全上下文、权限或文档失焦导致失败时回退到选区复制
 * @param value 需要写入系统剪贴板的文本
 */
async function writeClipboardText(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    return true
  }
  catch {
    return copyBySelection(value)
  }
}

/**
 * 复制内容；内容为空或复制失败时会直接给出提示
 * @param clipboardOptions 复制成功状态持续时间等显示配置
 * @returns 复制方法与复制完成标记
 */
export function useClipboard(clipboardOptions: ClipboardOptions = {}) {
  const { t } = useI18n()

  /** 复制成功提示状态及其控制入口 */
  const { state: copied, setTrue: markCopied, setFalse: clearCopied } = useBoolean()

  /** 复制成功提示的自动复位计时器 */
  const { start: startCopiedWindow } = useTimeoutFn(clearCopied, clipboardOptions.copiedDuring ?? 1500, { immediate: false })

  /**
   * 复制文本并按结果给出提示
   * @param text 要复制的内容；空值不复制，提示后返回 false
   * @param options 自定义各类提示文案，`silent` 可关闭全部提示
   * @returns 是否复制成功
   */
  async function copy(text: Nullish<string>, options: CopyOptions = {}) {
    const value = toInputString(text)

    if (!value) {
      if (!options.silent) {
        toast.warning(options.emptyMessage ?? t('common.copyEmpty'))
      }
      return false
    }

    const succeeded = await writeClipboardText(value)

    if (!succeeded) {
      if (!options.silent) {
        toast.error(options.errorMessage ?? t('common.copyFailed'))
      }
      return false
    }

    markCopied()
    startCopiedWindow()
    if (!options.silent && options.successToast !== false) {
      toast.success(options.successMessage ?? t('common.copySuccess'))
    }
    return true
  }

  return { copy, copied }
}

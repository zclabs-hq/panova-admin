import type { FormDialogWidth, FormSheetWidth } from '@panova/framework/components/form'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { delay } from 'es-toolkit'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** 抽屉宽度预设的展示顺序 */
export const SHEET_WIDTHS: readonly FormSheetWidth[] = Object.freeze([
  'sm',
  'md',
  'lg',
  'xl',
])

/** 弹窗宽度预设的展示顺序 */
export const DIALOG_WIDTHS: readonly FormDialogWidth[] = Object.freeze(['sm', 'md', 'lg', 'xl'])

/** 带箭头浮层的弹出方向 */
export type DemoArrowSide = 'top' | 'right' | 'bottom' | 'left'

/** 带箭头浮层演示的方向顺序 */
export const ARROW_SIDES: readonly DemoArrowSide[] = Object.freeze(['top', 'right', 'bottom', 'left'])

/** 模拟一次确认请求的耗时 */
function simulateRequest(): Promise<void> {
  return delay(800)
}

/**
 * 弹层与确认演示：确认弹窗、气泡确认和不同宽度的抽屉与弹窗
 *
 * @returns 各弹层的开关、宽度与确认回调
 */
export function useOverlayPlayground() {
  const { t } = useI18n()

  /** 确认弹窗开关 */
  const { state: confirmOpen, setTrue: showConfirm, setFalse: hideConfirm } = useBoolean()

  /** 确认弹窗提交中 */
  const { state: confirmLoading, setTrue: startConfirm, setFalse: stopConfirm } = useBoolean()

  /** 抽屉开关 */
  const { state: sheetOpen, setTrue: showSheet } = useBoolean()

  /** 抽屉当前宽度 */
  const sheetWidth = ref<FormSheetWidth>('md')

  /** 弹窗开关 */
  const { state: dialogOpen, setTrue: showDialog } = useBoolean()

  /** 弹窗当前宽度 */
  const dialogWidth = ref<FormDialogWidth>('md')

  /** 打开确认弹窗 */
  function handleOpenConfirmDialog() {
    showConfirm()
  }

  /** 确认弹窗点击确认：模拟请求后关闭 */
  async function handleConfirm() {
    startConfirm()
    try {
      await simulateRequest()
      toast.success(t('page.playground.overlay.confirmed'))
      hideConfirm()
    }
    finally {
      stopConfirm()
    }
  }

  /** 气泡确认点击确认：返回后气泡自动关闭 */
  async function handleConfirmPopover() {
    await simulateRequest()
    toast.success(t('page.playground.overlay.confirmed'))
  }

  /**
   * 按指定宽度打开抽屉
   * @param width 抽屉宽度预设
   */
  function handleOpenSheet(width: FormSheetWidth) {
    sheetWidth.value = width
    showSheet()
  }

  /**
   * 按指定宽度打开弹窗
   * @param width 弹窗宽度预设
   */
  function handleOpenDialog(width: FormDialogWidth) {
    dialogWidth.value = width
    showDialog()
  }

  return {
    confirmOpen,
    confirmLoading,
    handleOpenConfirmDialog,
    handleConfirm,
    handleConfirmPopover,
    sheetOpen,
    sheetWidth,
    handleOpenSheet,
    dialogOpen,
    dialogWidth,
    handleOpenDialog,
  }
}

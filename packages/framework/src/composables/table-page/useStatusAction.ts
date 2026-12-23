import type { ConfirmDialogContext } from '@panova/framework/components/form'
import type { CommonStatus } from '@panova/framework/enums'
import { COMMON_STATUS, toggleStatus } from '@panova/framework/enums'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/** 启停状态切换的配置 */
export interface StatusActionOptions<TRow> {
  /** 状态更新接口，`newStatus` 为目标状态 */
  api: (row: TRow, newStatus: CommonStatus) => Promise<unknown>
  /** 读取目标行名称，用于拼装确认弹窗提示 */
  name: (row: TRow) => string
  /** 状态更新成功后执行 */
  onSuccess?: () => Promise<void> | void
}

/** 启停状态切换暴露的弹窗上下文与打开方法 */
export interface StatusAction<TRow extends { status: CommonStatus }> {
  /** 状态切换确认弹窗上下文，可传给 `<ConfirmDialog :ctx="status.dialog" />` */
  dialog: ConfirmDialogContext
  /** 打开状态切换确认弹窗，省略 `nextStatus` 时自动取当前状态的相反值 */
  handleOpenDialog: (row: TRow, nextStatus?: CommonStatus) => void
}

interface ChangeTarget<TRow> {
  row: TRow
  newStatus: CommonStatus
}

/**
 * 处理通用启停状态切换前的确认弹窗与提交状态
 * @param options 状态更新接口、名称读取与成功回调
 * @returns 状态确认弹窗上下文与打开方法
 */
export function useStatusAction<TRow extends { status: CommonStatus }>(
  options: StatusActionOptions<TRow>,
): StatusAction<TRow> {
  const { t } = useI18n()

  /** 状态切换确认弹窗的开关状态 */
  const { state: open, setTrue: show, setFalse: hide } = useBoolean()

  /** 状态提交中的防重放标志 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 打开弹窗时暂存的目标行与目标状态，提交成功后清空 */
  const target = shallowRef<Nullable<ChangeTarget<TRow>>>(null)

  /** 当前目标记录和目标状态对应的确认文案 */
  const message = computed(() => {
    const current = target.value

    if (!current) {
      return ''
    }

    const name = options.name(current.row)

    return current.newStatus === COMMON_STATUS.ENABLED
      ? t('common.enableConfirm', { name })
      : t('common.disableConfirm', { name })
  })

  /**
   * 记下目标记录与目标状态并打开确认弹窗，未指定状态时自动切换为相反值
   * @param row 待切换状态的记录
   * @param nextStatus 目标状态，省略时按当前 `row.status` 取反
   */
  function handleOpenDialog(row: TRow, nextStatus: CommonStatus = toggleStatus(row.status)) {
    target.value = { row, newStatus: nextStatus }
    show()
  }

  /** 提交状态更新请求，成功后提示、关闭弹窗并刷新调用方 */
  async function handleSubmit() {
    const current = target.value

    if (!current) {
      return
    }
    startSubmit()
    try {
      await options.api(current.row, current.newStatus)
      toast.success(current.newStatus === COMMON_STATUS.ENABLED
        ? t('common.enableSuccess')
        : t('common.disableSuccess'))
      hide()
      target.value = null
      await options.onSuccess?.()
    }
    finally {
      stopSubmit()
    }
  }

  return {
    dialog: {
      open,
      message,
      submitting,
      confirm: handleSubmit,
      close: hide,
    },
    handleOpenDialog,
  }
}

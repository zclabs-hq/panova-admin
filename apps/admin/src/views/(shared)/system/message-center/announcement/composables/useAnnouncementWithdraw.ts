import type { AnnouncementResult } from '@panova/framework/service/api'
import { fetchAnnouncementWithdraw } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/** 撤回原因的最大长度，与后端一致 */
export const WITHDRAW_REASON_MAX = 500

/**
 * 撤回公告：须填写原因；已经发出的邮件和短信无法收回
 *
 * @param onWithdrawn 撤回后刷新列表
 * @returns 弹窗状态、原因和提交方法
 */
export function useAnnouncementWithdraw(onWithdrawn: () => Promise<void> | void) {
  const { t } = useI18n()

  /** 弹窗开关 */
  const { state: open, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

  /** 撤回请求进行中，确认按钮据此防止重复提交 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 要撤回的公告 */
  const target = shallowRef<Nullable<AnnouncementResult>>(null)

  /** 撤回原因 */
  const reason = ref('')

  /**
   * 记下要撤回的公告并清空上次填写的原因，再打开弹窗
   *
   * @param row 要撤回的公告
   */
  function handleOpenDialog(row: AnnouncementResult) {
    target.value = row
    reason.value = ''
    showDialog()
  }

  /**
   * 原因输入框的双向绑定写回
   *
   * @param value 输入的原因
   */
  function setReason(value: string) {
    reason.value = value
  }

  /** 原因去掉首尾空白后提交，为空时不提交；成功后关闭弹窗并刷新列表 */
  async function handleSubmit() {
    const row = target.value

    if (!row || reason.value.trim() === '') {
      return
    }
    startSubmit()
    try {
      await fetchAnnouncementWithdraw(row.id, {
        reason: reason.value.trim(),
        version: row.version,
      })
      toast.success(t('page.system.announcement.withdrawn'))
      hideDialog()
      await onWithdrawn()
    }
    finally {
      stopSubmit()
    }
  }

  return {
    open,
    handleCloseDialog: hideDialog,
    submitting,
    target,
    reason,
    setReason,
    handleOpenDialog,
    handleSubmit,
  }
}

export type UseAnnouncementWithdrawReturn = ReturnType<typeof useAnnouncementWithdraw>

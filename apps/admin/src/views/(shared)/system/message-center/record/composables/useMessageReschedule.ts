import type { MessageResult } from '@panova/framework/service/api'
import { toBusinessDateTime, toInstantString } from '@panova/framework/lib/dayjs'
import { fetchMessageReschedule } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/** 时间选择器只精确到分钟 */
const PICKER_FORMAT = 'YYYY-MM-DDTHH:mm'

/**
 * 修改手动预约的发送时间：弹窗预填原时间，提交后刷新列表
 *
 * @param onRescheduled 修改成功后刷新列表
 * @returns 弹窗状态、所选时间和提交方法
 */
export function useMessageReschedule(onRescheduled: () => Promise<void> | void) {
  const { t } = useI18n()

  /** 弹窗开关 */
  const { state: open, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

  /** 修改请求进行中，确认按钮据此防止重复提交 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 要修改的消息 */
  const target = shallowRef<Nullable<MessageResult>>(null)

  /** 选择器中的本地时间 */
  const sendAt = ref('')

  /**
   * 记下要修改的消息并预填原发送时间，再打开弹窗
   *
   * @param row 要修改的消息
   */
  function handleOpenDialog(row: MessageResult) {
    target.value = row
    sendAt.value = toBusinessDateTime(row.sendAt, PICKER_FORMAT)
    showDialog()
  }

  /**
   * 时间选择器的双向绑定写回
   *
   * @param value 选择的本地时间，清空时为空字符串
   */
  function setSendAt(value: string) {
    sendAt.value = value
  }

  /** 未选时间不提交；时间是否晚于当前由后端判断，成功后关闭弹窗并刷新列表 */
  async function handleSubmit() {
    const row = target.value

    if (!row || sendAt.value === '') {
      return
    }
    startSubmit()
    try {
      await fetchMessageReschedule(row.id, {
        sendAt: toInstantString(sendAt.value),
        version: row.version,
      })
      toast.success(t('page.system.messageRecord.rescheduleSuccess'))
      hideDialog()
      await onRescheduled()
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
    sendAt,
    setSendAt,
    handleOpenDialog,
    handleSubmit,
  }
}

export type UseMessageRescheduleReturn = ReturnType<typeof useMessageReschedule>

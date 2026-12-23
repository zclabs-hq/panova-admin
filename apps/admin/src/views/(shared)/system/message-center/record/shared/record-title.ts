import type { MessageResult } from '@panova/framework/service/api'
import { toDisplayText } from '@panova/utils/display'

/**
 * 只显示具体内容标题，尚未生成标题时保留空值占位
 *
 * @param message 发送记录的标题
 * @returns 用于列表、明细和确认提示的标题
 */
export function getMessageRecordTitle(message: Pick<MessageResult, 'title'>): string {
  return toDisplayText(message.title?.trim())
}

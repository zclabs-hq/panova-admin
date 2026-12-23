import { OPERATION_TYPE } from '../generated'

/**
 * 判断是否为附件类操作，附件操作带文件清单，不带修改项
 *
 * @param type 操作类型
 * @returns 上传或删除附件时为 true
 */
export function isAttachmentOperation(type: Nullish<string>): boolean {
  return type === OPERATION_TYPE.FILE_UPLOAD || type === OPERATION_TYPE.FILE_REMOVE
}

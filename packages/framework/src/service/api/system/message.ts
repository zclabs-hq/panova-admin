import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  MessageDeliveryAddressResult,
  MessageDeliveryPageParams,
  MessageDeliveryReceiverResult,
  MessageDeliveryStatsResult,
  MessageManualSendOptionsResult,
  MessageManualSendParams,
  MessagePageParams,
  MessageRescheduleParams,
  MessageResult,
} from './message.types'
import { http } from '@panova/framework/service/request'

// 发送记录与手动发送的后端接口，平台与租户工作区共用路径，按当前工作区读写

/**
 * 分页查询发送记录
 *
 * @param data 分页和筛选条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 发送记录分页结果
 */
export function fetchMessagePage(data: MessagePageParams, context?: FetchRequestContext) {
  return http.post<PageResult<MessageResult>>('/sys/message/page', data, { signal: context?.signal })
}

/**
 * 按接收人分页查询一条消息的投递明细
 *
 * @param id 消息 ID
 * @param data 分页、关键字、渠道和状态
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 每个接收人一行，带该接收人在各渠道的投递
 */
export function fetchMessageDeliveryPage(id: string, data: MessageDeliveryPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<MessageDeliveryReceiverResult>>(`/sys/message/${id}/deliveries/page`, data, { signal: context?.signal })
}

/**
 * 查询一条消息的投递统计
 *
 * @param id 消息 ID
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 接收人数和按渠道、状态的投递数
 */
export function fetchMessageDeliveryStats(id: string, context?: FetchRequestContext) {
  return http.get<MessageDeliveryStatsResult>(`/sys/message/${id}/deliveries/stats`, undefined, { signal: context?.signal })
}

/**
 * 查询手动发送表单的下拉选项
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 手动发送场景、接收人可选项和渠道账号
 */
export function fetchMessageManualSendOptions(context?: FetchRequestContext) {
  return http.get<MessageManualSendOptionsResult>('/sys/message/manual/options', undefined, { signal: context?.signal })
}

/**
 * 手动发送通知
 *
 * @param data 标题、正文、渠道、接收范围和预约时间
 * @returns 消息 ID
 */
export function fetchMessageManualSend(data: MessageManualSendParams) {
  return http.post<string>('/sys/message/manual', data)
}

/**
 * 取消尚未开始处理的消息
 *
 * @param id 消息 ID
 * @returns 取消结果
 */
export function fetchMessageCancel(id: string) {
  return http.post<null>(`/sys/message/${id}/cancel`)
}

/**
 * 修改手动预约的发送时间，只改时间，范围、渠道和正文不变
 *
 * @param id 消息 ID
 * @param data 新的发送时间（带时区偏移）与版本号
 * @returns 修改结果
 */
export function fetchMessageReschedule(id: string, data: MessageRescheduleParams) {
  return http.put<null>(`/sys/message/${id}/send-at`, data)
}

/**
 * 重试一条失败的投递：重新生成内容后再次发送
 *
 * @param id 消息 ID
 * @param deliveryId 投递 ID
 * @param reason 操作原因，可为空
 * @returns 操作结果
 */
export function fetchMessageDeliveryRetry(id: string, deliveryId: string, reason?: string) {
  return http.post<null>(`/sys/message/${id}/deliveries/${deliveryId}/retry`, { reason })
}

/**
 * 查看一条投递的完整地址，每次查看记入操作日志
 *
 * @param id 消息 ID
 * @param deliveryId 投递 ID
 * @returns 完整邮箱或手机号
 */
export function fetchMessageDeliveryAddress(id: string, deliveryId: string) {
  return http.get<MessageDeliveryAddressResult>(`/sys/message/${id}/deliveries/${deliveryId}/address`)
}

/**
 * 平台按名称或编码搜索可查询的租户
 * @param keyword 租户名称或编码关键词
 */
export function fetchMessageTenantOptions(keyword?: string) {
  return http.get<Record<string, string>>('/sys/message/tenants', { keyword })
}

import type { CommonStatus } from '@panova/framework/enums'
import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  MessageChannelCreateParams,
  MessageChannelDriverResult,
  MessageChannelPageParams,
  MessageChannelResult,
  MessageChannelTestParams,
  MessageChannelUpdateParams,
} from './message-channel.types'
import { http } from '@panova/framework/service/request'

// 消息渠道账号的后端接口，仅平台工作区可用

/**
 * 已安装的渠道驱动及配置项
 *
 * @param signal 取消信号
 * @returns 驱动列表
 */
export function fetchMessageChannelDrivers(signal?: AbortSignal) {
  return http.get<MessageChannelDriverResult[]>('/sys/message-channel/drivers', undefined, { signal })
}

/**
 * 分页查询渠道账号
 *
 * @param params 查询条件和分页
 * @param context 请求上下文，可用取消信号终止过期请求
 * @returns 渠道账号分页结果
 */
export function fetchMessageChannelPage(params: MessageChannelPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<MessageChannelResult>>('/sys/message-channel/page', params, { signal: context?.signal })
}

/**
 * 查询渠道账号详情，不含密钥内容
 *
 * @param id 账号 ID
 * @returns 渠道账号
 */
export function fetchMessageChannelById(id: string) {
  return http.get<MessageChannelResult>(`/sys/message-channel/${id}`)
}

/**
 * 新建渠道账号
 *
 * @param data 编码、驱动和配置项
 * @returns 新账号 ID
 */
export function fetchMessageChannelCreate(data: MessageChannelCreateParams) {
  return http.post<string>('/sys/message-channel', data)
}

/**
 * 修改渠道账号
 *
 * @param data 名称、配置项和版本号
 * @returns 修改结果
 */
export function fetchMessageChannelUpdate(data: MessageChannelUpdateParams) {
  return http.put('/sys/message-channel', data)
}

/**
 * 启用或停用渠道账号
 *
 * @param id 账号 ID
 * @param status 目标状态
 * @returns 修改结果
 */
export function fetchMessageChannelUpdateStatus(id: string, status: CommonStatus) {
  return http.patch(`/sys/message-channel/${id}/status`, { status })
}

/**
 * 设为该渠道类型的默认账号
 *
 * @param id 账号 ID
 * @returns 修改结果
 */
export function fetchMessageChannelSetDefault(id: string) {
  return http.patch(`/sys/message-channel/${id}/default`)
}

/**
 * 删除渠道账号；已被场景、模板引用或已有发送记录的账号不能删除
 *
 * @param ids 账号 ID
 * @returns 删除结果
 */
export function fetchMessageChannelDelete(ids: string[]) {
  return http.delete('/sys/message-channel', { data: ids })
}

/**
 * 用表单中的配置检查连接，不发送消息也不保存
 *
 * @param data 表单中的配置
 * @returns 测试结果
 */
export function fetchMessageChannelTest(data: MessageChannelTestParams) {
  return http.post('/sys/message-channel/test', data)
}

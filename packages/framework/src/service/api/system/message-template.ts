import type { FetchRequestContext } from '@panova/framework/service/types'
import type {
  MessageTemplateCreateParams,
  MessageTemplatePreviewParams,
  MessageTemplatePreviewResult,
  MessageTemplateResult,
  MessageTemplateTestParams,
  MessageTemplateUpdateParams,
} from './message-template.types'
import type { MessageDeliveryResult } from './message.types'
import type { UserContextOptionsResult } from './user.types'
import { http } from '@panova/framework/service/request'

// 消息模板的后端接口，平台与租户工作区共用路径，按当前工作区读写

/**
 * 查询当前工作区的模板及使用它的场景，租户还返回平台模板
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 模板列表，不含内容
 */
export function fetchMessageTemplateList(context?: FetchRequestContext) {
  return http.get<MessageTemplateResult[]>('/sys/message-template', undefined, { signal: context?.signal })
}

/**
 * 查询一份模板，含各渠道、各语言的内容和可插入的变量；租户查看平台模板时只读
 *
 * @param id 模板 ID
 * @returns 模板
 */
export function fetchMessageTemplate(id: string) {
  return http.get<MessageTemplateResult>(`/sys/message-template/${id}`)
}

/**
 * 查询在场景中新建模板的草稿，内容取指定的底稿，未指定时取场景当前的默认模板
 *
 * @param sceneCode 场景编码
 * @param templateCode 底稿模板编码，须是场景的可用模板
 * @returns 草稿，没有 id、编码和版本号
 */
export function fetchMessageTemplateDraft(sceneCode: string, templateCode?: string) {
  return http.get<MessageTemplateResult>('/sys/message-template/draft', { sceneCode, templateCode })
}

/**
 * 新建模板，新建后关联到当前工作区的该场景，默认模板不变
 *
 * @param data 场景、编码、名称、语言、内容和短信账号
 * @returns 新模板的 ID
 */
export function fetchMessageTemplateCreate(data: MessageTemplateCreateParams) {
  return http.post<string>('/sys/message-template', data)
}

/**
 * 修改模板，整份替换，编码不变；须满足使用它的全部场景
 *
 * @param id 模板 ID
 * @param data 名称、语言、内容和短信账号
 * @returns 保存结果
 */
export function fetchMessageTemplateUpdate(id: string, data: MessageTemplateUpdateParams) {
  return http.put(`/sys/message-template/${id}`, data)
}

/**
 * 删除模板，预置模板或被场景关联时后端拒绝
 *
 * @param id 模板 ID
 * @param version 模板版本号
 * @returns 删除结果
 */
export function fetchMessageTemplateRemove(id: string, version?: number) {
  return http.delete(`/sys/message-template/${id}`, {
    data: { version },
  })
}

/**
 * 用变量示例值渲染编辑中的内容，不保存
 *
 * @param data 模板 ID 或场景编码，以及渠道、语言和编辑中的内容
 * @returns 渲染结果
 */
export function fetchMessageTemplatePreview(data: MessageTemplatePreviewParams) {
  return http.post<MessageTemplatePreviewResult>('/sys/message-template/preview', data)
}

/**
 * 查询测试发送可选的接收人
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 当前工作区的角色、组织、部门、岗位和有效成员
 */
export function fetchMessageTemplateTestOptions(context?: FetchRequestContext) {
  return http.get<UserContextOptionsResult>('/sys/message-template/test/options', undefined, { signal: context?.signal })
}

/**
 * 用已保存的模板直接测试发送邮件或短信，只发给选定的用户和地址，不写发送记录
 *
 * @param id 模板 ID
 * @param data 场景、渠道、接收人和变量取值
 * @returns 每个接收人在各渠道的发送结果
 */
export function fetchMessageTemplateTest(id: string, data: MessageTemplateTestParams) {
  return http.post<MessageDeliveryResult[]>(`/sys/message-template/${id}/test`, data)
}

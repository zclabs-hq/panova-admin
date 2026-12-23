import type { FetchRequestContext, IdVersionParams } from '@panova/framework/service/types'
import type {
  MessageReceiverPreviewParams,
  MessageReceiverPreviewResult,
  MessageSceneEditOptionsResult,
  MessageSceneResult,
  MessageSceneUpdateParams,
} from './message-scene.types'
import { http } from '@panova/framework/service/request'

// 消息场景的后端接口，平台与租户工作区共用路径，按当前工作区读写

/**
 * 查询代码注册的全部场景及当前工作区的配置
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 场景列表
 */
export function fetchMessageSceneList(context?: FetchRequestContext) {
  return http.get<MessageSceneResult[]>('/sys/message-scene', undefined, { signal: context?.signal })
}

/**
 * 查询场景配置表单的下拉选项
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 渠道账号和接收人可选项
 */
export function fetchMessageSceneOptions(context?: FetchRequestContext) {
  return http.get<MessageSceneEditOptionsResult>('/sys/message-scene/options', undefined, { signal: context?.signal })
}

/**
 * 查询单个场景，规则中失效的引用会标出
 *
 * @param sceneCode 场景编码
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 场景
 */
export function fetchMessageScene(sceneCode: string, context?: FetchRequestContext) {
  return http.get<MessageSceneResult>('/sys/message-scene/detail', { sceneCode }, { signal: context?.signal })
}

/**
 * 保存场景配置，首次保存会新建当前工作区的配置
 *
 * @param data 场景编码、名称、状态、渠道和接收人规则
 * @returns 保存结果
 */
export function fetchMessageSceneUpdate(data: MessageSceneUpdateParams) {
  return http.put('/sys/message-scene', data)
}

/**
 * 删除当前工作区的配置，恢复为代码中的默认值
 *
 * @param data 已保存配置的 ID 与版本号
 * @returns 恢复结果
 */
export function fetchMessageSceneRestore(data: Partial<IdVersionParams>) {
  return http.delete('/sys/message-scene', { data })
}

/**
 * 按编辑中的规则预览接收人，不发送消息
 *
 * @param data 场景编码、规则和模拟的业务数据
 * @returns 接收人和被跳过的规则
 */
export function fetchMessageScenePreview(data: MessageReceiverPreviewParams) {
  return http.post<MessageReceiverPreviewResult>('/sys/message-scene/preview', data)
}

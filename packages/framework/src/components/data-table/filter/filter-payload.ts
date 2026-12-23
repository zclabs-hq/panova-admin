import { klona } from 'klona/json'

/**
 * 复制筛选协议数据
 * 筛选条件只包含接口允许的 JSON 值，使用 klona 可以安全处理 Vue 状态中的普通对象和数组
 * @param value 只含 JSON 值的筛选协议数据
 */
export function cloneFilterPayload<T>(value: T): T {
  return klona(value)
}

import { CanceledError } from 'axios'
import { readonly, shallowRef } from 'vue'

/** 当前登录状态的版本号，用于阻止旧身份的请求更新新会话 */
const revisionState = shallowRef(0)

/**
 * 登录状态的版本号，用于区分不同身份的请求；需要在切换身份时重置状态的地方监听它
 * 查询缓存在切换身份时由 auth store 整体清空，查询键不用带它
 */
export const authRequestRevision = readonly(revisionState)

/**
 * 请求拦截器在发起请求时保存当前版本号，响应返回后据此检查身份是否变化
 */
export function peekAuthRequestRevision(): number {
  return revisionState.value
}

/** auth store 在改写凭证前递增，旧请求返回后不得更新新会话状态 */
export function bumpAuthRequestRevision(): number {
  revisionState.value += 1
  return revisionState.value
}

/**
 * 异步步骤跨越身份切换时立即终止，旧身份的请求统一按取消结束
 * @param revision 请求发起时捕获的登录状态版本号
 */
export function ensureCurrentAuthRequestRevision(revision: number): void {
  if (revision !== revisionState.value) {
    throw new CanceledError()
  }
}

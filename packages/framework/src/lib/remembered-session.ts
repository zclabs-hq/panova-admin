import { STORAGE_KEY } from '@panova/framework/constants/storage'
import { storage } from '@panova/framework/lib/storage'

/**
 * 勾选“记住我”后保存在 localStorage 的刷新令牌
 * 访问令牌仍在 sessionStorage；关闭全部标签页或重启浏览器后，用这里的刷新令牌换取新凭证
 * 只保存正式登录会话的刷新令牌，代入令牌不写入；localStorage 中的值等于当前刷新令牌时，会话才算已记住
 */
export const rememberedRefreshToken = {
  /** 读取已记住的刷新令牌，没有时返回 null */
  get(): Nullable<string> {
    return storage.local.get(STORAGE_KEY.REMEMBERED_REFRESH_TOKEN)
  },

  /**
   * 记住当前会话的刷新令牌
   * @param refreshToken 当前会话的刷新令牌
   */
  set(refreshToken: string) {
    storage.local.set(STORAGE_KEY.REMEMBERED_REFRESH_TOKEN, refreshToken)
  },

  /** 清除已记住的刷新令牌 */
  clear() {
    storage.local.remove(STORAGE_KEY.REMEMBERED_REFRESH_TOKEN)
  },

  /**
   * 刷新令牌轮换后同步更新；只有轮换前的令牌已被记住时才覆盖，未记住的会话不写入
   * @param previous 轮换前的刷新令牌
   * @param next 轮换后的刷新令牌
   */
  follow(previous: Nullable<string>, next: string) {
    if (previous && storage.local.get(STORAGE_KEY.REMEMBERED_REFRESH_TOKEN) === previous) {
      storage.local.set(STORAGE_KEY.REMEMBERED_REFRESH_TOKEN, next)
    }
  },
}

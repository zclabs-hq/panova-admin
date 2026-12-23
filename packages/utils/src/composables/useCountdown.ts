import { useIntervalFn, useNow } from '@vueuse/core'

/**
 * 从现在起若干秒后的截止时间戳
 * @param seconds 秒数，通常是后端返回的重发间隔或有效期
 * @returns 截止时间戳，单位毫秒
 */
function deadlineAfter(seconds: number): number {
  return Date.now() + seconds * 1000
}

/**
 * 按截止时间戳计算剩余秒数，每秒刷新一次，用于验证码重发间隔、身份验证令牌有效期等倒计时
 * @returns 计算剩余秒数和截止时间戳的方法
 */
export function useCountdown() {
  /** 每秒推进一次的当前时间，组件卸载后 useIntervalFn 会停掉 */
  const now = useNow({
    scheduler: update => useIntervalFn(update, 1000),
  })

  /**
   * 距离截止时间还有多少秒，向上取整
   * @param deadline 截止时间戳，单位毫秒
   * @returns 剩余秒数，已到期时为 0
   */
  function secondsUntil(deadline: number): number {
    return Math.max(0, Math.ceil((deadline - now.value.getTime()) / 1000))
  }

  return { secondsUntil, deadlineAfter }
}

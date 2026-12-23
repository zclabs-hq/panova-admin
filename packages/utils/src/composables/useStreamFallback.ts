import type { EventHookOn } from '@vueuse/core'
import type { MaybeRefOrGetter } from 'vue'
import { useIntervalFn } from '@vueuse/core'
import { toValue, watch } from 'vue'

/** 依赖站内实时提醒连接的数据，在连接不可用时怎样补查 */
interface UseStreamFallbackOptions {
  /** 连接当前是否可用 */
  connected: MaybeRefOrGetter<boolean>
  /** 连接断开后重新连上时触发，首次建立连接不触发 */
  onReconnected: EventHookOn<void>
  /** 连接断开期间的查询间隔，单位毫秒 */
  interval: number
  /** 断开期间是否需要查询，例如有进行中的任务时；不传时一直需要 */
  active?: MaybeRefOrGetter<boolean>
  /** 查询一次最新数据 */
  refresh: () => void
}

/**
 * 实时提醒断线期间定时补查，重连后补查一次，首次加载由调用方负责
 *
 * @param options 连接状态、重连通知、查询间隔、是否需要查询与查询方法
 */
export function useStreamFallback(options: UseStreamFallbackOptions) {
  /** 断开期间的定时查询，连接恢复或不再需要时暂停 */
  const polling = useIntervalFn(options.refresh, options.interval, { immediate: false })

  watch(
    () => !toValue(options.connected) && toValue(options.active ?? true),
    (shouldPoll) => {
      if (shouldPoll) {
        polling.resume()
      }
      else {
        polling.pause()
      }
    },
    { immediate: true },
  )

  // 推送在断开期间会丢，重新连上时不论是否需要定时查询都补查一次
  options.onReconnected(options.refresh)
}

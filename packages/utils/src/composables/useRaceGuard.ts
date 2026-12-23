import { useBoolean } from './useBoolean'

/**
 * 仅处理最后一次异步调用的结果并维护加载状态，不取消已发出的请求
 *
 * @returns loading 加载态、受守卫的 run 执行器，以及作废进行中调用结果的 invalidate
 */
export function useRaceGuard() {
  /** 最新一轮受控请求的加载状态 */
  const { state: loading, setTrue: startLoading, setFalse: stopLoading } = useBoolean()

  // 每次 run 自增，作为「本次调用是否仍是最新」的判定基准
  let sequence = 0

  /**
   * 执行一次受守卫的异步任务：进入即置 loading，仅最后一次调用负责复位 loading
   *
   * @param task 实际加载逻辑；每个 await 之后用 isStale 判断结果是否已被更新的调用取代
   * @returns task 的返回值；本次已过期时返回 undefined
   */
  async function run<T>(task: (isStale: () => boolean) => Promise<T>): Promise<T | undefined> {
    // 本次调用序号，后续调用开始后本次结果即失效
    const current = ++sequence

    /**
     * 判断本任务是否已被后续请求或显式失效操作作废
     */
    const isStale = () => current !== sequence

    startLoading()
    try {
      const result = await task(isStale)

      return isStale()
        ? undefined
        : result
    }
    finally {
      // 只有最新调用能结束加载状态，旧响应不能提前关闭加载提示
      if (!isStale()) {
        stopLoading()
      }
    }
  }

  /** 作废进行中的调用结果并复位 loading；已经发出的请求仍需由调用方取消 */
  function invalidate() {
    sequence += 1
    stopLoading()
  }

  return { loading, run, invalidate }
}

export type UseRaceGuardReturn = ReturnType<typeof useRaceGuard>

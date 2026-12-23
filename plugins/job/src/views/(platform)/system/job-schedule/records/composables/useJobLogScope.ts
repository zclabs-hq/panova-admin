import type { JobLogScopeResult } from '#/service/api'
import { isCancel } from '@panova/framework/service/request'
import { isForbiddenError } from '@panova/framework/service/request-error'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, onScopeDispose, shallowRef } from 'vue'
import { fetchJobLogScope } from '#/service/api'

/** 日志查询和清理共用服务端授权范围，失败和空授权分别展示 */
export function useJobLogScope() {
  /** 成功读取的授权范围；失败后不能继续使用旧范围 */
  const result = shallowRef<JobLogScopeResult | null>(null)

  /** 首次读取范围时先展示加载状态 */
  const { state: loading, setTrue: startLoading, setFalse: stopLoading } = useBoolean(true)

  /** 范围请求失败后保留重试入口 */
  const { state: failed, setTrue: markFailed, setFalse: clearFailed } = useBoolean()

  /** 无权访问与暂时无法读取使用不同提示 */
  const { state: denied, setValue: setDenied, setFalse: clearDenied } = useBoolean()

  /** 现存和已删除的历史分组由同一接口提供 */
  const groups = computed(() => result.value?.groups ?? [])

  /** 已成功读取范围，即使当前范围为空也不自动重复请求 */
  const ready = computed(() => result.value !== null)

  /** 范围未就绪或没有可选分组时，禁止列表查询 */
  const canQuery = computed(() => ready.value && !loading.value && groups.value.length > 0)

  /** 执行器只能选具体分组，不提供「全部」 */
  const options = computed(() => groups.value.map(group => ({ value: group.id, label: group.name })))

  /** 初始查询第一个分组 */
  const defaultGroup = computed(() => groups.value[0]?.id)

  let controller: AbortController | null = null
  let generation = 0

  /** 页面离开或销毁后，旧范围响应不能再写回 */
  function cancel() {
    generation += 1
    controller?.abort()
    controller = null
    stopLoading()
  }

  /** 读取授权范围，不把接口失败转成空授权 */
  async function load(): Promise<boolean> {
    // 1. 阻止重复加载，为本次请求编号并清空上次的结果和错误状态
    if (controller)
      return false

    // 本次请求的编号，用于识别取消后返回的旧响应
    const version = ++generation

    controller = new AbortController()
    result.value = null
    startLoading()
    clearFailed()
    clearDenied()
    try {
      // 2. 读取服务端授权，仅在请求未被取消或替代时更新结果
      const scope = await fetchJobLogScope({ signal: controller.signal })

      if (version !== generation)
        return false
      result.value = scope
      return true
    }
    catch (error) {
      // 无权限与读取失败分别标记；取消请求不显示错误
      if (version === generation && !isCancel(error)) {
        markFailed()
        setDenied(isForbiddenError(error))
        toastRequestError(error)
      }
      return false
    }
    finally {
      // 3. 仅清理本次请求的加载状态，避免影响取消后发起的新请求
      if (version === generation) {
        controller = null
        stopLoading()
      }
    }
  }

  onScopeDispose(cancel)

  return {
    groups,
    ready,
    canQuery,
    options,
    defaultGroup,
    loading,
    failed,
    denied,
    load,
    cancel,
  }
}

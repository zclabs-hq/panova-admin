import { useBoolean } from '@panova/utils/composables/useBoolean'
import { ref } from 'vue'

/** 详情标签页；sensitive 才触发正文或堆栈查询 */
export type LogDetailPane = 'summary' | 'request' | 'context' | 'sensitive'

/** 记录用户是否已展开正文或堆栈；重新打开记录时清除上一次的加载意图 */
export function useLogSensitivePane() {
  /** 记录和清除用户请求查看敏感内容的意图 */
  const { state: requested, setTrue: markRequested, setFalse: clearRequested } = useBoolean()

  /** 当前详情标签页 */
  const pane = ref<LogDetailPane>('summary')

  /** 恢复概要视图，并清除上一次请求敏感内容的标记 */
  function reset() {
    pane.value = 'summary'
    clearRequested()
  }

  /**
   * 更新当前展示区域，有权限时记录用户查看敏感内容的意图
   * @param next 下一次选中的详情页签
   * @param canFetch 当前身份是否允许请求敏感详情
   */
  function selectPane(next: string, canFetch: boolean) {
    pane.value = next === 'sensitive' || next === 'request' || next === 'context'
      ? next
      : 'summary'
    if (pane.value === 'sensitive' && canFetch) {
      markRequested()
    }
  }

  return { pane, requested, reset, selectPane }
}

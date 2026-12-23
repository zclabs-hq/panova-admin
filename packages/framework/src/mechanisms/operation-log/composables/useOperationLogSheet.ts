import type { BaseVO } from '@panova/framework/service/types'
import type { RouteLocationRaw } from 'vue-router'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { OPERATION_LOG_ROUTE_SUFFIX, OPERATION_LOG_SELECTED_QUERY } from '@panova/framework/constants'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { onDeactivated, shallowRef } from 'vue'

/** 抽屉顶部显示的创建和最后修改信息，取自列表行 */
export type OperationLogAudit = Pick<BaseVO, 'createdByName' | 'createdAt' | 'updatedByName' | 'updatedAt'>

/** 抽屉当前查看的单据 */
export interface OperationLogTarget {
  /** 单据 ID */
  id: string
  /** 标题下方的单据名，通常为单据号加类型 */
  title: string
  /** 创建和最后修改信息，列表行没有时不显示 */
  audit?: OperationLogAudit
}

/**
 * 列表页的操作记录抽屉：打开、关闭和跳到完整日志页
 * 完整日志页的路由名在创建时按当前列表页固定，同目录没有 `operation-log.ts` 时不显示入口
 *
 * @returns 抽屉状态、当前单据和打开方法
 */
export function useOperationLogSheet() {
  const { route, router, navigateTo } = useNavigation()

  /** 抽屉开关 */
  const { state: open, setTrue: showSheet, setFalse: close } = useBoolean()

  /** 当前查看的单据 */
  const target = shallowRef<Nullable<OperationLogTarget>>(null)

  /** 完整日志页的路由名，由列表页路由名加后缀得到 */
  const pageRouteName = `${String(route.name ?? '')}${OPERATION_LOG_ROUTE_SUFFIX}`

  /** 列表页是否声明了操作日志页 */
  const hasFullPage = router.hasRoute(pageRouteName)

  /**
   * 打开某张单据的操作记录
   *
   * @param id 单据 ID
   * @param title 单据名，通常为单据号加类型
   * @param audit 列表行的创建和最后修改信息
   */
  function show(id: string, title: string, audit?: OperationLogAudit) {
    target.value = { id, title, audit }
    showSheet()
  }

  /**
   * 在新页签打开当前单据的完整日志，并关闭抽屉
   *
   * @param operationId 要选中的操作，不传时选中最新一条
   */
  async function openFullPage(operationId?: string) {
    if (!target.value || !hasFullPage)
      return

    const to: RouteLocationRaw = {
      name: pageRouteName,
      params: { id: target.value.id },
      query: operationId
        ? { [OPERATION_LOG_SELECTED_QUERY]: operationId }
        : undefined,
    }

    close()
    await navigateTo(to)
  }

  // 列表页进入缓存时收起抽屉，回来后不残留上一张单据
  onDeactivated(close)

  return {
    open,
    target,
    hasFullPage,
    show,
    close,
    openFullPage,
  }
}

export type OperationLogSheetContext = ReturnType<typeof useOperationLogSheet>

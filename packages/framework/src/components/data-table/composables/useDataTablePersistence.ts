import type { UseTableInitializeReturn } from '@panova/framework/composables/table-filter'
import type { TableLayoutDraft } from '@panova/framework/stores/table-layout'
import type { DataTableLayoutSnapshot } from '@panova/framework/types/table-layout'
import type { RowData } from '@tanstack/vue-table'
import type { DataTableInstance } from '../types'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useTableLayoutStore } from '@panova/framework/stores/table-layout'
import { layoutSnapshotSchema } from '@panova/framework/types/table-layout'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { hashKey } from '@tanstack/vue-query'
import { watchDebounced } from '@vueuse/core'
import { klona } from 'klona/json'
import { onScopeDispose, watch } from 'vue'
import { isSystemColumn } from '../utils/column'

/** 列布局持久化参数 */
interface UseDataTablePersistenceOptions<TRow extends RowData> {
  /** TanStack Table 实例 */
  table: DataTableInstance<TRow>
  /** 跨会话稳定且每张业务表唯一的标识 */
  tableKey: string
  /** 与当前表格共用的统一初始化查询实例 */
  initialization: UseTableInitializeReturn
}

/**
 * 解析布局快照原文，仅当包含至少一项有效布局字段时返回
 *
 * @param raw 后端下发或当前会话写入的布局
 * @returns 校验通过的表格布局；无记录、仅含版本号或格式损坏时返回 null
 */
function parseSnapshot(raw: unknown) {
  if (raw == null) {
    return null
  }

  const result = layoutSnapshotSchema.safeParse(raw)

  return result.success && Object.keys(result.data).length > 0
    ? result.data
    : null
}

/**
 * 去掉系统列的显隐设置；拖拽、选择等系统列仍由组件配置控制
 *
 * @param table TanStack Table 实例，用来查列的 meta 信息
 * @param visibility 待过滤的列显隐映射
 * @returns 只包含普通数据列的显隐映射
 */
function stripSystemVisibility<TRow extends RowData>(
  table: DataTableInstance<TRow>,
  visibility: Record<string, boolean>,
) {
  const result: Record<string, boolean> = {}

  for (const [id, visible] of Object.entries(visibility)) {
    const column = table.getColumn(id)

    if (column == null || !isSystemColumn(column)) {
      result[id] = visible
    }
  }
  return result
}

/**
 * 只比较用户可调整的列状态，权限变化增减固定列时不触发保存
 * @param snapshot 当前布局
 */
function stableLayoutKey(snapshot: DataTableLayoutSnapshot) {
  return hashKey([snapshot.columnOrder, snapshot.columnSizing, snapshot.columnVisibility])
}

/**
 * 用同一份服务端快照恢复列布局并记录编辑版本
 * @param options 当前表格及其初始化查询
 */
export function useDataTablePersistence<TRow extends RowData>(
  options: UseDataTablePersistenceOptions<TRow>,
) {
  const { table, tableKey, initialization } = options

  if (tableKey.trim().length === 0) {
    throw new Error('[数据表格] 表格标识（tableKey）不能为空')
  }

  const { state: isDisposed, setTrue: markDisposed } = useBoolean()

  const layoutStore = useTableLayoutStore()

  /** 离开页面后队列仍要提交最后一次编辑，因此需复制列状态 */
  function snapshot(): DataTableLayoutSnapshot {
    const state = table.store.get()

    return klona({
      columnOrder: state.columnOrder,
      columnSizing: state.columnSizing,
      columnVisibility: stripSystemVisibility(table, state.columnVisibility),
    })
  }

  const defaults = snapshot()

  const defaultKey = stableLayoutKey(defaults)

  let draft: TableLayoutDraft | undefined
  let latestKey = defaultKey

  /**
   * 恢复时整份替换，避免在租户或版本切换后残留上一份布局的列显隐
   * @param layout 当前用户在该工作区的列设置
   */
  function apply(layout: DataTableLayoutSnapshot) {
    table.setColumnOrder(layout.columnOrder ?? defaults.columnOrder ?? [])
    table.setColumnSizing(layout.columnSizing ?? defaults.columnSizing ?? {})
    table.setColumnVisibility(stripSystemVisibility(table, layout.columnVisibility ?? defaults.columnVisibility ?? {}))
  }

  /** 卸载补交和防抖回调共用最近提交的快照，连续改回原值时仍会发出最后一次修改 */
  function syncCurrentLayout() {
    const scope = initialization.scope.value

    if (!scope || !draft || draft.conflicted || isDisposed.value) {
      return
    }

    const current = snapshot()

    const key = stableLayoutKey(current)

    if (key === latestKey) {
      return
    }
    latestKey = key

    const submitted = draft

    const target = key === defaultKey
      ? null
      : current

    void layoutStore.syncLayout(scope, submitted, target)
      .catch((error: unknown) => {
        if (scope.generation === layoutStore.syncGeneration && (submitted.conflicted || key === latestKey)) {
          toastRequestError(error)
        }
      })
  }

  watch(initialization.scopeKey, () => {
    draft = undefined
    apply(defaults)
    latestKey = stableLayoutKey(snapshot())
  }, { flush: 'sync' })

  watch(
    [
      initialization.data,
      initialization.dataUpdatedAt,
      initialization.isSuccess,
      initialization.fetchStatus,
    ],
    ([data, , success, fetchStatus]) => {
      const scope = initialization.scope.value

      if (!scope || !data || !success || fetchStatus !== 'idle') {
        return
      }

      const pending = layoutStore.getDraft(scope)

      if (pending?.conflicted) {
        return
      }

      const current = snapshot()

      const changed = stableLayoutKey(current) !== latestKey

      const version = data.layout?.version ?? null

      // 防抖或写入期间始终沿用用户看到的版本，已记录冲突时，重新载入的结果取代旧草稿
      if (draft && !draft.conflicted && (changed || draft.pending || (draft.version ?? -1) >= (version ?? -1))) {
        return
      }

      const changedDuringLoad = !draft && changed

      draft = pending ?? {
        version,
        snapshot: parseSnapshot(data.layout),
      }
      apply(draft.snapshot ?? defaults)
      latestKey = stableLayoutKey(snapshot())

      // 第一次读取较慢时，保留等待期间改动的列，不覆盖其他已保存的设置
      if (changedDuringLoad) {
        const restored = snapshot()

        apply({
          ...restored,
          columnOrder: current.columnOrder?.length ? current.columnOrder : restored.columnOrder,
          columnSizing: {
            ...restored.columnSizing,
            ...current.columnSizing,
          },
          columnVisibility: {
            ...restored.columnVisibility,
            ...current.columnVisibility,
          },
        })
        syncCurrentLayout()
      }
    },
    { immediate: true },
  )

  /** 冲突时先取回最新服务端布局，不能直接按新版本清空其他窗口的修改 */
  function clear() {
    if (draft?.conflicted) {
      void initialization.refetch({ cancelRefetch: false })
      return
    }
    apply(defaults)
    syncCurrentLayout()
  }

  onScopeDispose(() => {
    syncCurrentLayout()
    markDisposed()
  })

  // store.get() 不提供响应式依赖，逐项监听对应的 atom
  watchDebounced(
    () => [
      table.atoms.columnOrder.get(),
      table.atoms.columnSizing.get(),
      table.atoms.columnVisibility.get(),
    ],
    syncCurrentLayout,
    {
      deep: true,
      flush: 'post',
      debounce: 1000,
      maxWait: 5000,
    },
  )

  return { clear }
}

import type { TableInitializeResult, TableLayoutResult } from '@panova/framework/service/api'
import type { DataTableLayoutSnapshot } from '@panova/framework/types/table-layout'
import { RESULT_CODE } from '@panova/framework/enums'
import { fetchResetTableLayout, fetchSaveTableLayout } from '@panova/framework/service/api'
import { queryClient } from '@panova/framework/service/query-client'
import { toBizError } from '@panova/framework/service/request-error'
import { hashKey } from '@tanstack/vue-query'
import { noop } from 'es-toolkit'
import { defineStore } from 'pinia'
import { ref } from 'vue'

/** 一份列布局在同一工作区的不同语言间共享 */
export interface TableLayoutScope {
  generation: number
  userId: string
  workspaceType: string
  tenantId: Nullable<string>
  tableKey: string
}

/** 版本跟随用户实际看到的布局，仅由这份草稿自己的写入推进 */
export interface TableLayoutDraft {
  version: Nullable<number>
  snapshot: Nullable<DataTableLayoutSnapshot>
  pending?: Promise<void>
  conflicted?: boolean
}

/** 初始化查询键的首项 */
export const TABLE_INITIALIZE_QUERY_PREFIX = 'table-initialize'

/**
 * 仅更新当前作用域的列布局，保留字段权限的过期时间和错误状态
 * @param scope 保存时的身份和表格
 * @param layout 已落库的列布局，重置后只有版本号
 */
function updateCachedLayouts(scope: TableLayoutScope, layout: TableLayoutResult) {
  const queries = queryClient.getQueryCache().findAll({
    queryKey: [TABLE_INITIALIZE_QUERY_PREFIX, scope],
  })

  for (const query of queries) {
    /** 只向有效的初始化结果写回更高版本，失败的权限读取仍须重试 */
    const update = () => {
      if (query.state.status !== 'success' || query.state.isInvalidated) {
        return
      }
      queryClient.setQueryData<TableInitializeResult>(query.queryKey, previous =>
        previous && (previous.layout?.version ?? -1) < layout.version
          ? { ...previous, layout }
          : undefined, { updatedAt: query.state.dataUpdatedAt })
    }

    // 授权变更会清空旧缓存，等这次读取完成后再合入已保存的布局
    if (query.state.fetchStatus !== 'idle' && query.promise) {
      void query.promise.then(update, noop)
    }
    else {
      update()
    }
  }
}

/** 只保留未确认的列调整，重新挂载时可接续正在写入的草稿 */
export const useTableLayoutStore = defineStore('table-layout', () => {
  const drafts = new Map<string, TableLayoutDraft>()

  const syncGeneration = ref(0)

  let controller = new AbortController()

  /**
   * 取出同一身份下尚未确认的布局
   * @param scope 当前工作区和表格
   */
  function getDraft(scope: TableLayoutScope) {
    return drafts.get(hashKey([scope]))
  }

  /**
   * 重新加载成功后丢弃冲突的旧草稿，不把它套用到新版本
   * @param scope 当前工作区和表格
   */
  function discardConflict(scope: TableLayoutScope) {
    if (getDraft(scope)?.conflicted) {
      drafts.delete(hashKey([scope]))
    }
  }

  /**
   * 同表写入串行执行，已排队的修改只继承自身上次提交的版本，不取后台刷新读到的版本
   * @param scope 操作发起时的身份和表格
   * @param draft 当前界面的编辑基线
   * @param snapshot 完整布局，null 代表重置
   */
  function syncLayout(
    scope: TableLayoutScope,
    draft: TableLayoutDraft,
    snapshot: Nullable<DataTableLayoutSnapshot>,
  ) {
    if (scope.generation !== syncGeneration.value || draft.conflicted) {
      return Promise.resolve()
    }

    const key = hashKey([scope])

    const { signal } = controller

    /** 必须等前一笔插入成功后，才能确定重置时应当提交的版本 */
    const write = async () => {
      if (signal.aborted || draft.conflicted) {
        return
      }

      const saved = snapshot != null
        ? await fetchSaveTableLayout(scope.tableKey, draft.version, snapshot, { signal })
        : draft.version != null
          ? await fetchResetTableLayout(scope.tableKey, draft.version, { signal })
          : null

      if (!signal.aborted && saved != null) {
        draft.version = saved.version
        updateCachedLayouts(scope, saved)
      }
    }

    const previous = drafts.get(key)?.pending

    draft.snapshot = snapshot
    drafts.set(key, draft)

    const current = (previous ?? Promise.resolve()).then(write).catch((error: unknown) => {
      if (!signal.aborted && toBizError(error)?.code === RESULT_CODE.CONCURRENT_UPDATE) {
        draft.conflicted = true
        void queryClient.invalidateQueries({
          queryKey: [TABLE_INITIALIZE_QUERY_PREFIX, scope],
          refetchType: 'none',
        })
      }
      throw error
    })

    const tail = current.then(noop, noop)

    draft.pending = tail
    void tail.then(() => {
      if (draft.pending === tail) {
        draft.pending = undefined
        if (!draft.conflicted && drafts.get(key) === draft) {
          drafts.delete(key)
        }
      }
    })
    return current
  }

  /** 取消旧身份的所有在途写入，排队中的操作也随之失效 */
  function clear() {
    controller.abort()
    syncGeneration.value += 1
    controller = new AbortController()
    drafts.clear()
  }

  return {
    syncGeneration,
    getDraft,
    discardConflict,
    syncLayout,
    clear,
  }
})

import type { DataScopeType } from '@panova/framework/enums'
import type { FilterGroup } from '@panova/framework/service/api'
import { dataScopeAllowsFilter, dataScopeRequiresFilter, dataScopeRequiresIds } from '@panova/framework/enums'

/** 资源读写规则编辑器使用的范围草稿 */
export interface DataScopeDraft {
  dataScopeType: DataScopeType
  dataScopeIds: string[]
  dataScopeFilter?: FilterGroup | null
}

/** 提交前范围校验的失败原因 */
export type DataScopeValidationIssue = 'empty_filter' | 'empty_ids'

/**
 * 检查筛选树是否至少含一条规则
 * @param filter 当前筛选分组
 */
function hasDataScopeFilterContent(filter: FilterGroup | null | undefined): boolean {
  return (filter?.children.length ?? 0) > 0
}

/**
 * 切换范围类型时保留或清除筛选树
 * @param nextType 目标范围类型
 * @param current 当前草稿
 * @param patch 本次变更
 */
function mergeDataScopeFilter(
  nextType: DataScopeType,
  current: DataScopeDraft,
  patch: Partial<DataScopeDraft>,
): FilterGroup | null | undefined {
  if (dataScopeAllowsFilter(nextType)) {
    return patch.dataScopeFilter === undefined
      ? current.dataScopeFilter
      : patch.dataScopeFilter
  }
  if (patch.dataScopeFilter !== undefined)
    return patch.dataScopeFilter
  return null
}

/**
 * 合并读写规则草稿，非指定对象类型清空旧 ID
 * @param current 当前草稿
 * @param patch 本次编辑的字段
 */
export function mergeScopeDraft(current: DataScopeDraft, patch: Partial<DataScopeDraft>): DataScopeDraft {
  const nextType = patch.dataScopeType ?? current.dataScopeType

  return {
    dataScopeType: nextType,
    dataScopeIds: dataScopeRequiresIds(nextType)
      ? (patch.dataScopeIds ?? current.dataScopeIds)
      : [],
    dataScopeFilter: mergeDataScopeFilter(nextType, current, patch),
  }
}

/**
 * 校验资源规则所需的指定对象和筛选条件
 * @param scope 待提交的读或写范围
 */
export function findDataScopeValidationIssue(scope: DataScopeDraft): DataScopeValidationIssue | null {
  if (dataScopeRequiresFilter(scope.dataScopeType) && !hasDataScopeFilterContent(scope.dataScopeFilter))
    return 'empty_filter'
  if (dataScopeRequiresIds(scope.dataScopeType) && scope.dataScopeIds.length === 0)
    return 'empty_ids'
  return null
}

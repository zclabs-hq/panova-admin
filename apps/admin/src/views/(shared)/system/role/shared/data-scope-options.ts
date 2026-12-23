import type { SysUserResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { getUserDisplayName } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'

/** 指定用户范围下，候选用户每页加载的条数；持续加载直到最后一页 */
export const DATA_SCOPE_USER_PAGE_SIZE = 50

/** 数据范围选择器的选项，用户候选会带上副行文字 */
export interface DataScopeSelectOption extends SelectOption {
  /** 用户候选的副行，一般是账号 */
  secondary?: string
}

/**
 * 用户候选分两行显示：首行是展示名，次行是账号；展示名本身就是账号时，次行改显示邮箱或留空
 *
 * @param user 候选用户
 * @returns 带副行和搜索文本的选项
 */
export function toUserSelectOption(
  user: Pick<SysUserResult, 'id' | 'account' | 'realName' | 'nickname' | 'email'>,
): DataScopeSelectOption {
  const primary = getUserDisplayName(user) || user.id

  const secondary = primary === user.account
    ? (isPresent(user.email)
        ? user.email
        : undefined)
    : user.account

  return {
    label: primary,
    value: user.id,
    secondary,
    searchText: [
      user.realName,
      user.nickname,
      user.account,
      user.email,
    ]
      .filter(isPresent)
      .join(' '),
  }
}

/**
 * 按选项值合并多批选项，后加入的覆盖先加入的，这样真实用户能替换掉“不可用”占位
 *
 * @param batches 按加载顺序排列的选项批次
 * @returns 去重后的选项列表
 */
export function mergeDataScopeSelectOptions(
  ...batches: DataScopeSelectOption[][]
): DataScopeSelectOption[] {
  const byValue = new Map<string, DataScopeSelectOption>()

  for (const batch of batches) {
    for (const option of batch) {
      byValue.set(String(option.value), option)
    }
  }
  return [
    ...byValue.values(),
  ]
}

/**
 * 保证已选的 ID 都能在选项里找到；不在当前候选页的，用“不可用”占位补上，避免触发器显示裸 ID 或空白
 *
 * @param options 已加载的选项
 * @param selectedIds 当前已选的 ID
 * @param unavailableLabel 占位选项的文案
 * @returns 补齐占位后的选项列表
 */
export function withUnavailableSelectedOptions(
  options: DataScopeSelectOption[],
  selectedIds: readonly string[],
  unavailableLabel: string,
): DataScopeSelectOption[] {
  const known = new Set(options.map(option => String(option.value)))

  const missing = selectedIds
    .filter(id => id.length > 0 && !known.has(id))
    .map(id => ({ label: unavailableLabel, value: id, searchText: unavailableLabel }))

  if (missing.length === 0) {
    return options
  }
  return mergeDataScopeSelectOptions(missing, options)
}

/**
 * 根据分页结果判断还有没有下一页
 *
 * @param pageNo 当前页码，从 1 开始
 * @param totalPages 总页数
 * @returns 还能继续加载时返回 true
 */
export function canLoadMoreDataScopeUsers(pageNo: number, totalPages: number): boolean {
  return pageNo > 0 && totalPages > 0 && pageNo < totalPages
}

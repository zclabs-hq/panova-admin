/** 基础筛选多选回显最多展示的选项数，超出后追加省略号 */
const VISIBLE_OPTION_COUNT = 2

/**
 * 把已选选项名称收成基础筛选触发器文案
 * 只展示值本身，不带包含或不包含等操作符
 * @param labels 已选选项的显示名称
 */
export function formatSelectedOptionSummary(labels: string[]): string {
  if (labels.length === 0) {
    return ''
  }

  const visible = labels.slice(0, VISIBLE_OPTION_COUNT).join(' | ')

  return labels.length > VISIBLE_OPTION_COUNT
    ? `${visible}...`
    : visible
}

/** 选项值只能是字符串或数字 */
export type TransferOptionValue = string | number

/** 左右选择列表共用的选项格式 */
export interface TransferOption {
  /** 选项的唯一值 */
  value: TransferOptionValue
  /** 主文案 */
  label: string
  /** 次级文案，例如编号或英文标识 */
  subLabel?: string
  /** 辅助描述文案 */
  description?: string
  /** 选项禁用；左右两栏都不参与切换与批量操作 */
  disabled?: boolean
}

/** 树形穿梭框节点 */
export interface TreeTransferOption extends TransferOption {
  /** 子节点；空数组等价于叶子 */
  children?: TreeTransferOption[]
}

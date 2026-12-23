import type { DataTableDensity } from '../types'

/** 一档密度在表格各部位的样式 */
interface DensityPreset {
  /** 表头单元格的高度、内边距和字号 */
  header: string
  /** 数据行和页脚单元格的内边距和字号 */
  cell: string
  /** 首次加载的骨架行高度，与带操作按钮的数据行一致，数据回来后表格高度不跳动 */
  skeletonRow: string
  /** 空态单元格：内边距各档相同，密度差异由最小高度承担 */
  stateCell: string
  /** 带操作按钮的数据行高度（rem）：控件高 1.75rem 加单元格上下内边距，底边框另算 1px；虚拟滚动据此估算首屏滚动条长度 */
  estimatedRowRem: number
}

/** 表格各密度的样式；改一档密度只改这里，骨架行高与估算行高要和单元格内边距保持一致 */
export const DENSITY_PRESETS: Readonly<Record<DataTableDensity, DensityPreset>> = Object.freeze({
  sm: {
    header: 'h-control px-tight py-1 text-xs',
    cell: 'px-tight py-1 text-xs',
    skeletonRow: 'h-9',
    stateCell: 'min-h-16 px-tight py-base',
    estimatedRowRem: 2.25,
  },
  md: {
    header: 'h-control-spacious px-tight py-1.5 text-sm',
    cell: 'px-tight py-1.5 text-sm',
    skeletonRow: 'h-10',
    stateCell: 'min-h-20 px-tight py-base',
    estimatedRowRem: 2.5,
  },
  lg: {
    header: 'h-control-prominent p-tight text-sm',
    cell: 'p-tight text-sm',
    skeletonRow: 'h-11',
    stateCell: 'min-h-24 px-tight py-base',
    estimatedRowRem: 2.75,
  },
})

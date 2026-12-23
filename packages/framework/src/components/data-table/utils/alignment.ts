import type { RowData } from '@tanstack/vue-table'
import type { DataTableAlign, DataTableColumnInstance } from '../types'

/** 单元格文本三种对齐方式对应的 CSS 类名 */
const textAlignClasses: Record<DataTableAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}

/** `inline-flex` 元素三种水平对齐方式对应的 CSS 类名 */
const contentAlignClasses: Record<DataTableAlign, string> = {
  left: 'justify-start',
  center: 'justify-center',
  right: 'justify-end',
}

/**
 * 解析列的实际对齐方式：表头优先用 `headerAlign`，单元格和页脚共用 `align`，默认居中
 *
 * @param column 目标列
 * @param placement 取表头还是单元格位置的对齐配置
 * @returns 实际生效的对齐方式
 */
export function getColumnAlign<TRow extends RowData>(
  column: DataTableColumnInstance<TRow>,
  placement: 'header' | 'cell',
): DataTableAlign {
  return placement === 'header'
    ? column.columnDef.meta?.headerAlign ?? column.columnDef.meta?.align ?? 'center'
    : column.columnDef.meta?.align ?? 'center'
}

/**
 * 根据列配置返回文本对齐所需的 CSS 类名
 *
 * @param column 目标列
 * @param placement 用于表头还是单元格
 * @returns 对应的 text-* 对齐类名
 */
export function getTextAlignClass<TRow extends RowData>(
  column: DataTableColumnInstance<TRow>,
  placement: 'header' | 'cell',
) {
  return textAlignClasses[getColumnAlign(column, placement)]
}

/**
 * 表头使用 `inline-flex` 放置文字、排序和筛选按钮，因此单独计算水平对齐
 *
 * @param column 目标列
 * @returns 对应的 justify-* 对齐类名
 */
export function getHeaderContentAlignClass<TRow extends RowData>(column: DataTableColumnInstance<TRow>) {
  return contentAlignClasses[getColumnAlign(column, 'header')]
}

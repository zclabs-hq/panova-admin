import type { RowData } from '@tanstack/vue-table'
import type { CSSProperties } from 'vue'
import type { DataTableColumn, DataTableColumnFixed, DataTableColumnInstance } from '../types'

/** 需要固定到起始侧的系统列类型 */
const SYSTEM_START_KINDS = new Set(['drag', 'selection', 'index'])

/** 需要固定到结束侧的系统列类型 */
const SYSTEM_END_KINDS = new Set(['actions'])

/**
 * 根据列定义确定固定方向
 *
 * 系统列按 `meta.kind` 固定，业务列使用 `fixed`；系统列规则优先
 *
 * @param column 列定义，读取 `meta.kind` 与 `fixed`
 * @returns 应固定的方向；不固定时返回 null
 */
export function pinnedSide<TRow extends RowData>(
  column: Pick<DataTableColumn<TRow>, 'fixed' | 'meta'>,
): Nullable<DataTableColumnFixed> {
  const kind = column.meta?.kind

  if (kind != null && SYSTEM_START_KINDS.has(kind)) {
    return 'start'
  }
  if (kind != null && SYSTEM_END_KINDS.has(kind)) {
    return 'end'
  }
  return column.fixed ?? null
}

/**
 * 紧凑系统列（拖拽、选择、序号）在表头、单元格和页脚统一使用的尺寸类名
 *
 * @param column 目标列
 * @returns 拖拽列更窄；选择和序号列固定宽度并居中；其他列返回空串
 */
export function getSystemColumnSizeClass<TRow extends RowData>(
  column: DataTableColumnInstance<TRow>,
): string {
  const kind = column.columnDef.meta?.kind

  if (kind === 'drag') {
    return 'w-7 min-w-7 px-1! text-center'
  }
  if (kind != null && SYSTEM_START_KINDS.has(kind)) {
    return 'w-10 min-w-10 px-tight! text-center has-[[role=checkbox]]:pr-tight! *:[[role=checkbox]]:block'
  }
  return ''
}

/**
 * 判断当前项后面是否是结束侧固定列，用于去掉交界处的重复边框
 *
 * @param items 同一行的表头或单元格集合，均带有 `column` 实例
 * @param index 当前项在集合中的下标
 * @returns 下一列固定在结束侧时返回 true
 */
export function isBeforeEndPinnedColumn<TRow extends RowData>(
  items: { column: DataTableColumnInstance<TRow> }[],
  index: number,
): boolean {
  return items[index + 1]?.column.getIsPinned() === 'end'
}

/**
 * 根据列自身的固定状态生成 sticky 类名，不额外维护一份固定状态
 *
 * @param column 目标列
 * @param layer 应用在表头、单元格还是页脚，三者背景色与层级不同
 * @param options 斑马纹配置；奇数行需要换用条纹背景，避免固定列露出下层内容
 * @param options.striped 当前表格是否开启斑马纹
 * @param options.rowIndex 当前行下标，用于判断奇偶行
 * @returns sticky 定位所需的类名列表；列未固定时返回空串
 */
export function getPinnedColumnClass<TRow extends RowData>(
  column: DataTableColumnInstance<TRow>,
  layer: 'header' | 'cell' | 'footer',
  options?: { striped?: boolean, rowIndex?: number },
) {
  const pinned = column.getIsPinned()

  if (!pinned) {
    return ''
  }

  const isStripedRow = options?.striped === true
    && options.rowIndex !== undefined
    && options.rowIndex % 2 === 1

  // 层级从低到高：普通单元格、固定列、吸顶表头、固定列的表头和页脚、加载遮罩
  return [
    'sticky',
    layer === 'header' && 'bg-muted',
    layer === 'cell' && (isStripedRow ? 'sticky-cell-striped' : 'bg-table-surface'),
    layer === 'cell' && 'bg-clip-padding transition-colors group-hover:bg-table-surface-hover group-data-[state=selected]:bg-selection group-data-[state=selected]:group-hover:bg-selection',
    layer === 'footer' && 'bg-muted',
    layer === 'header' && 'z-40',
    layer === 'cell' && 'z-20',
    layer === 'footer' && 'z-40',
    column.getIsLastColumn('start') && 'border-r-0! sticky-cell-left',
    column.getIsFirstColumn('end') && 'border-l-0! sticky-cell-right',
  ]
}

/**
 * 计算列宽和固定偏移，二者都读取列实例的尺寸，避免显示宽度和固定位置不一致
 *
 * @param column 目标列
 * @returns 包含列宽和固定偏移的行内样式
 */
export function getColumnLayoutStyle<TRow extends RowData>(
  column: DataTableColumnInstance<TRow>,
): CSSProperties {
  const pinned = column.getIsPinned()

  const style: CSSProperties & Record<`--${string}`, string> = {
    '--data-table-column-width': `${column.getSize()}px`,
    '--data-table-column-left': 'auto',
    '--data-table-column-right': 'auto',
  }

  if (pinned === 'start') {
    style['--data-table-column-left'] = `${column.getStart('start')}px`
  }
  if (pinned === 'end') {
    style['--data-table-column-right'] = `${column.getAfter('end')}px`
  }

  return style
}

import type { RowData } from '@tanstack/vue-table'
import type { DataTableInstance } from '../types'
import { clamp } from 'es-toolkit/math'
import { computed, ref } from 'vue'
import { isBusinessColumn } from '../utils/column'

interface UseKeyboardNavigationOptions<TRow extends RowData> {
  /** 是否启用键盘导航 */
  enabled: () => boolean
  /** TanStack Table 实例，用来读取可见行列与选择状态 */
  table: DataTableInstance<TRow>
  /** 按回车键选中当前行时调用 */
  onActivate?: (rowIndex: number) => void
}

/**
 * 判断按键是否发生在输入框或可编辑区域里，此时不响应表格快捷键
 *
 * @param event 键盘事件
 * @returns 正在输入时返回 true
 */
function isEditingElement(event: KeyboardEvent) {
  const target = event.target instanceof HTMLElement
    ? event.target
    : null

  if (!target) {
    return false
  }

  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
}

/**
 * 键盘导航只记录坐标，实际高亮交给行/格组件展示
 *
 * @param options 启用开关、表格实例与回车激活回调
 * @returns 焦点坐标 ref 与容器聚焦、按键处理函数
 */
export function useKeyboardNavigation<TRow extends RowData>(options: UseKeyboardNavigationOptions<TRow>) {
  // -1 表示当前没有键盘焦点
  const focusedRowIndex = ref(-1)

  /** 当前聚焦的业务列下标，负一表示尚无焦点 */
  const focusedColIndex = ref(-1)

  /** 只允许可见业务列参与键盘导航 */
  const businessColumnIds = computed(() =>
    options.table
      .getVisibleLeafColumns()
      .filter(column => isBusinessColumn(column))
      .map(column => column.id),
  )

  /** 当前聚焦的业务列 ID，单元格直接按列 ID 判断焦点 */
  const focusedColumnId = computed(() => businessColumnIds.value[focusedColIndex.value])

  /** 返回当前表格中可参与键盘导航的行数 */
  function rowCount() {
    return options.table.getRowModel().rows.length
  }

  /**
   * 统计当前可导航范围
   *
   * @returns 参与键盘导航的业务列数
   */
  function columnCount() {
    return businessColumnIds.value.length
  }

  /**
   * 移动键盘焦点，将坐标限制在当前可见行列范围内，越界时停在边缘
   *
   * @param rowIndex 目标行下标
   * @param columnIndex 目标业务列下标
   */
  function moveTo(rowIndex: number, columnIndex: number) {
    focusedRowIndex.value = clamp(rowIndex, 0, Math.max(0, rowCount() - 1))
    focusedColIndex.value = clamp(columnIndex, 0, Math.max(0, columnCount() - 1))
  }

  /** 清除当前键盘导航焦点坐标 */
  function reset() {
    focusedRowIndex.value = -1
    focusedColIndex.value = -1
  }

  /** 表格首次获得焦点时，默认选中第一行第一列 */
  function handleContainerFocus() {
    if (options.enabled() && focusedRowIndex.value < 0 && rowCount() > 0) {
      moveTo(0, 0)
    }
  }

  /**
   * 处理方向键移动、回车激活、空格选中与 Esc 清焦点
   *
   * @param event 表格收到的键盘事件
   */
  function handleKeydown(event: KeyboardEvent) {
    // 1. 输入时或没有可导航的行列时，保留控件与浏览器原有按键行为
    if (!options.enabled() || isEditingElement(event)) {
      return
    }

    if (rowCount() === 0 || columnCount() === 0) {
      return
    }

    // 2. 尚未聚焦时从首行、首个业务列开始，全选快捷键单独处理
    const row = focusedRowIndex.value < 0
      ? 0
      : focusedRowIndex.value

    const col = focusedColIndex.value < 0
      ? 0
      : focusedColIndex.value

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault()
      options.table.toggleAllPageRowsSelected(true)
      return
    }

    // 3. 只拦截明确支持的导航键，其余按键保持浏览器默认行为
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        moveTo(row + 1, col)
        break
      case 'ArrowUp':
        event.preventDefault()
        moveTo(row - 1, col)
        break
      case 'ArrowRight':
        event.preventDefault()
        moveTo(row, col + 1)
        break
      case 'ArrowLeft':
        event.preventDefault()
        moveTo(row, col - 1)
        break
      case 'Enter':
        event.preventDefault()
        options.onActivate?.(row)
        break
      case ' ':
        event.preventDefault()
        options.table.getRowModel().rows[row]?.toggleSelected()
        break
      case 'Escape':
        event.preventDefault()
        reset()
        break
      default:
        break
    }
  }

  return {
    focusedColumnId,
    focusedRowIndex,
    handleContainerFocus,
    handleKeydown,
  }
}

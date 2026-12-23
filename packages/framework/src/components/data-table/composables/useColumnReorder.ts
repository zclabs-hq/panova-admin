import type { RowData } from '@tanstack/vue-table'
import type { DataTableHeaderInstance, DataTableInstance } from '../types'
import { onScopeDispose, shallowRef } from 'vue'
import { isBusinessColumn } from '../utils/column'
import { mergeReorderedColumns } from '../utils/column-order'

/**
 * 判断事件是否落在列宽调整手柄上，命中时不触发列拖拽
 *
 * @param event 表头上的指针或拖拽事件
 * @returns 命中手柄时返回 true
 */
function isColumnResizeHandle(event: Event) {
  return event.target instanceof Element && !!event.target.closest('[data-column-resize]')
}

/** 列拖拽排序的配置 */
export interface UseColumnReorderOptions<TRow extends RowData> {
  /** 是否启用列拖拽 */
  enabled: () => boolean
  /** TanStack Table 实例，用来读取列信息并保存新的列顺序 */
  table: DataTableInstance<TRow>
}

/**
 * 管理表头业务列拖拽排序状态
 *
 * @param options 启用开关与表格实例，见 {@link UseColumnReorderOptions}
 * @returns 拖拽中/放置目标列 id 与各拖拽事件处理函数
 */
export function useColumnReorder<TRow extends RowData>(options: UseColumnReorderOptions<TRow>) {
  /** 当前拖动源列 ID */
  const draggingColumnId = shallowRef<Nullable<string>>(null)

  /** 光标所在的可放置目标列 ID */
  const dropTargetColumnId = shallowRef<Nullable<string>>(null)

  /** 正在调整宽度的列，调宽期间禁止拖拽 */
  const resizingColumnId = shallowRef<Nullable<string>>(null)

  /** 取消列宽拖拽松手监听，避免同一次触摸注册的备用监听残留 */
  let resizeCleanupController: Nullable<AbortController> = null

  /**
   * 判断某个表头能否作为拖拽的源或目标
   *
   * @param header 待判断的表头
   * @returns 仅未固定的业务列允许拖拽，且列宽调整进行中一律返回 false
   */
  function canDrag(header: DataTableHeaderInstance<TRow>): boolean {
    return (
      !!options.enabled()
      && isBusinessColumn(header.column)
      && !header.column.getIsPinned()
      && !options.table.atoms.columnResizing.get().isResizingColumn
    )
  }

  /** 清除列宽调整中的列 ID，恢复列拖拽判定 */
  function clearResizingColumnId() {
    resizeCleanupController?.abort()
    resizeCleanupController = null
    resizingColumnId.value = null
  }

  onScopeDispose(clearResizingColumnId)

  /**
   * 指针按下时若命中列宽调整手柄，记录该列并注册一次性抬起监听
   * 调宽期间暂时抑制列拖拽
   *
   * @param header 按下位置所在的表头
   * @param event 鼠标或触摸按下事件
   */
  function handlePointerDown(header: DataTableHeaderInstance<TRow>, event: MouseEvent | TouchEvent) {
    if (!isColumnResizeHandle(event)) {
      return
    }

    resizeCleanupController?.abort()
    resizeCleanupController = new AbortController()
    resizingColumnId.value = header.column.id
    if (typeof document === 'undefined') {
      return
    }

    const { signal } = resizeCleanupController

    if (event.type === 'mousedown') {
      document.addEventListener('mouseup', clearResizingColumnId, { once: true, signal })
      return
    }

    document.addEventListener('touchend', clearResizingColumnId, { once: true, signal })
    document.addEventListener('touchcancel', clearResizingColumnId, { once: true, signal })
  }

  /**
   * 开始拖拽时记录源列 id，并初始化原生拖拽数据
   *
   * @param header 拖拽起点所在的表头
   * @param event 原生 dragstart 事件
   * @returns false 表示本次拖拽被拦截（正在调宽或该列不允许拖拽）
   */
  function handleDragStart(header: DataTableHeaderInstance<TRow>, event: DragEvent) {
    if (resizingColumnId.value === header.column.id || isColumnResizeHandle(event) || !canDrag(header)) {
      event.preventDefault()
      return false
    }
    draggingColumnId.value = header.column.id
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', header.column.id)
    }
    return true
  }

  /**
   * 记录当前可放置目标列，用于表头高亮与 drop 处理
   *
   * @param header 光标当前悬停的表头
   * @param event 原生 dragover 事件
   */
  function handleDragOver(header: DataTableHeaderInstance<TRow>, event: DragEvent) {
    if (!draggingColumnId.value || !canDrag(header)) {
      return
    }
    event.preventDefault()
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move'
    }
    dropTargetColumnId.value = header.column.id
  }

  /**
   * 放下列时只重排可移动业务列，系统列与固定列保持原位
   *
   * @param header 放置目标所在的表头
   * @param event 原生 drop 事件
   */
  function handleDrop(header: DataTableHeaderInstance<TRow>, event: DragEvent) {
    event.preventDefault()

    const fromId = draggingColumnId.value

    const toId = header.column.id

    draggingColumnId.value = null
    dropTargetColumnId.value = null
    resizingColumnId.value = null
    if (!fromId || fromId === toId || !canDrag(header)) {
      return
    }

    const allLeafIds = options.table.getAllLeafColumns().map(c => c.id)

    const movableIds = allLeafIds.filter((id) => {
      const col = options.table.getColumn(id)

      return col && isBusinessColumn(col) && !col.getIsPinned()
    })

    const sorted = movableIds.filter(id => id !== fromId)

    const toIndex = sorted.indexOf(toId)

    if (toIndex === -1) {
      return
    }
    sorted.splice(toIndex, 0, fromId)

    const movableSet = new Set(movableIds)

    options.table.setColumnOrder(
      mergeReorderedColumns(allLeafIds, sorted, id => movableSet.has(id)),
    )
  }

  /** 拖拽结束时清空源列和目标列状态 */
  function handleDragEnd() {
    draggingColumnId.value = null
    dropTargetColumnId.value = null
    resizingColumnId.value = null
  }

  /** 光标离开候选列时清除当前 drop 高亮 */
  function handleDragLeave() {
    dropTargetColumnId.value = null
  }

  return {
    draggingColumnId,
    dropTargetColumnId,
    canDrag,
    handlePointerDown,
    handleDragStart,
    handleDragOver,
    handleDrop,
    handleDragEnd,
    handleDragLeave,
  }
}

import type { RowData } from '@tanstack/vue-table'
import type { Ref } from 'vue'
import type { DataTableRowInstance, DataTableVirtualScrollConfig } from '../types'
import { useVirtualizer } from '@tanstack/vue-virtual'
import { computed } from 'vue'

/** 表体里的一行：数据行或其下方的详情行 */
export interface DataTableBodyRowEntry<TRow extends RowData> {
  /** 展示项类型：普通数据行或展开详情行 */
  kind: 'data' | 'detail'
  /** 提供给 v-for 的稳定 key */
  key: string
  /** TanStack 行实例 */
  row: DataTableRowInstance<TRow>
  /** 置顶、普通、置底三段连起来的可视行序，供斑马纹取奇偶 */
  displayRowIndex: number
  /** 虚拟滚动的展示下标；只有参与虚拟滚动的普通行才有 */
  virtualIndex?: number
}

/** 虚拟滚动时可视区上方或下方的占位行 */
export interface DataTableBodySpacer {
  /** 展示项类型 */
  kind: 'spacer'
  /** 提供给 v-for 的稳定 key */
  key: string
  /** 占位高度（px） */
  height: number
}

/** 表体按显示顺序渲染的一项 */
export type DataTableBodyEntry<TRow extends RowData> = DataTableBodyRowEntry<TRow> | DataTableBodySpacer

/** 行虚拟滚动的配置 */
interface UseRowVirtualizerOptions<TRow extends RowData> {
  /** 固定在表格顶部的行，不参与虚拟滚动 */
  topRows: () => DataTableRowInstance<TRow>[]
  /** 随主体滚动的普通行，行数超过阈值时只渲染视口附近的行 */
  rows: () => DataTableRowInstance<TRow>[]
  /** 固定在表格底部的行，不参与虚拟滚动 */
  bottomRows: () => DataTableRowInstance<TRow>[]
  /** 虚拟滚动绑定的滚动容器 */
  scrollElement: () => Nullable<HTMLElement>
  /** 虚拟滚动配置 */
  config: Ref<DataTableVirtualScrollConfig>
  /** 是否有详情插槽；有时展开的非树形父行下方多出一行详情 */
  hasDetailSlot: () => boolean
}

/** 数据行或详情行在本段内的位置，生成展示项前的中间结果 */
interface FlatRow<TRow extends RowData> {
  /** 展示项类型 */
  kind: 'data' | 'detail'
  /** TanStack 行实例 */
  row: DataTableRowInstance<TRow>
  /** 数据行在本段内的下标 */
  rowIndex: number
}

/**
 * 占位高度大于 0 时生成一行占位
 *
 * @param key 占位行的 key
 * @param height 占位高度（px）
 * @returns 零或一行占位
 */
function toSpacers(key: string, height: number): DataTableBodySpacer[] {
  return height > 0
    ? [
        { kind: 'spacer', key, height },
      ]
    : []
}

/**
 * 把一段数据行展开成「数据行 + 详情行」的序列
 * 树形父行展开的是子行，不插入详情行
 *
 * @param rows 同一段的数据行
 * @param hasDetailSlot 表格是否提供了详情插槽
 * @returns 按显示顺序排列的数据行和详情行
 */
function flattenRows<TRow extends RowData>(rows: DataTableRowInstance<TRow>[], hasDetailSlot: boolean): FlatRow<TRow>[] {
  return rows.flatMap((row, rowIndex) => {
    const item: FlatRow<TRow> = { kind: 'data', row, rowIndex }

    return hasDetailSlot && row.getIsExpanded() && row.subRows.length === 0
      ? [
          item,
          { kind: 'detail', row, rowIndex },
        ]
      : [item]
  })
}

/**
 * 兼容组件实例 ref 与原生元素 ref，统一解析为 HTMLElement
 *
 * @param el 模板 ref 取得的组件实例或元素
 * @returns 解析出的真实行元素；无法解析时返回 null
 */
function getElementFromRef(el: unknown) {
  if (el instanceof HTMLElement) {
    return el
  }
  if (el && typeof el === 'object') {
    // `DataTableRow` 最外层不是真实 HTML 元素，`$el` 只是占位节点
    // 因此组件会单独提供真实的行元素
    if ('rowElement' in el && el.rowElement instanceof HTMLElement) {
      return el.rowElement
    }
    if ('$el' in el && el.$el instanceof HTMLElement) {
      return el.$el
    }
  }
  return null
}

/**
 * 按显示顺序生成表体的全部展示项：置顶行、普通行、置底行，展开的行后面接详情行
 * 普通行超过阈值时只渲染视口附近的行，上下用占位行撑开滚动高度
 *
 * @param options 三段数据行、滚动容器与虚拟化配置，见 {@link UseRowVirtualizerOptions}
 * @returns 表体展示项与行高测量函数
 */
export function useRowVirtualizer<TRow extends RowData>(options: UseRowVirtualizerOptions<TRow>) {
  /** 普通行与其详情行，虚拟滚动按这个列表计数 */
  const flatItems = computed(() => flattenRows(options.rows(), options.hasDetailSlot()))

  /** 开启虚拟滚动且行数超过阈值时才虚拟化 */
  const useVirtual = computed(() => {
    const config = options.config.value

    return config.enabled && flatItems.value.length > config.gt
  })

  /** 虚拟项数量、滚动容器和稳定键的配置 */
  const virtualizerOptions = computed(() => ({
    count: useVirtual.value ? flatItems.value.length : 0,
    getScrollElement: options.scrollElement,
    estimateSize: () => options.config.value.estimatedSize,
    overscan: options.config.value.overscan,
    getItemKey: (index: number) => {
      const item = flatItems.value[index]

      return item
        ? `${item.kind}-${item.row.id}`
        : index
    },
  }))

  /** 按当前配置创建虚拟滚动实例 */
  const virtualizer = useVirtualizer(virtualizerOptions)

  /**
   * 把置顶或置底的一段行转成展示项；这两段不参与虚拟滚动
   *
   * @param segment 段名，写进 key 避免与普通行重复
   * @param rows 这一段的数据行
   * @param offset 这一段第一行之前的可视行数
   * @returns 这一段的展示项
   */
  function toPinnedItems(segment: 'top' | 'bottom', rows: DataTableRowInstance<TRow>[], offset: number): DataTableBodyRowEntry<TRow>[] {
    return flattenRows(rows, options.hasDetailSlot()).map(item => ({
      kind: item.kind,
      key: `${segment}-${item.kind}-${item.row.id}`,
      row: item.row,
      displayRowIndex: offset + item.rowIndex,
    }))
  }

  /**
   * 普通行的展示项；虚拟滚动时只取视口附近的行，并在前后补占位行
   *
   * @param offset 普通行之前的置顶行数
   * @returns 普通行段的展示项
   */
  function getCenterItems(offset: number): DataTableBodyEntry<TRow>[] {
    if (!useVirtual.value) {
      return flatItems.value.map((item, index) => ({
        kind: item.kind,
        key: `${item.kind}-${item.row.id}`,
        row: item.row,
        displayRowIndex: offset + item.rowIndex,
        virtualIndex: index,
      }))
    }

    const virtualItems = virtualizer.value.getVirtualItems()

    const last = virtualItems.at(-1)

    const padTop = virtualItems[0]?.start ?? 0

    const padBottom = last
      ? Math.max(0, virtualizer.value.getTotalSize() - last.end)
      : 0

    const visibleItems = virtualItems.flatMap((virtualRow): DataTableBodyRowEntry<TRow>[] => {
      const item = flatItems.value[virtualRow.index]

      return item
        ? [
            {
              kind: item.kind,
              key: `${item.kind}-${item.row.id}`,
              row: item.row,
              displayRowIndex: offset + item.rowIndex,
              virtualIndex: virtualRow.index,
            },
          ]
        : []
    })

    return [
      ...toSpacers('spacer-top', padTop),
      ...visibleItems,
      ...toSpacers('spacer-bottom', padBottom),
    ]
  }

  /** 表体按显示顺序渲染的全部展示项 */
  const bodyItems = computed<DataTableBodyEntry<TRow>[]>(() => {
    const topCount = options.topRows().length

    return [
      ...toPinnedItems('top', options.topRows(), 0),
      ...getCenterItems(topCount),
      ...toPinnedItems('bottom', options.bottomRows(), topCount + options.rows().length),
    ]
  })

  /**
   * 将真实行高回传给 virtualizer，非虚拟模式下不做测量
   *
   * @param el 当前渲染的表格行元素
   */
  function measureRow(el: unknown) {
    if (!useVirtual.value) {
      return
    }

    const node = getElementFromRef(el)

    if (node) {
      virtualizer.value.measureElement(node)
    }
  }

  return {
    bodyItems,
    measureRow,
  }
}

import type { RowData } from '@tanstack/vue-table'
import type { Ref, VNode } from 'vue'
import type { DataTableCellContext, DataTableColumn, DataTableHeaderContext } from '../types'
import { GripVertical } from '@lucide/vue'
import { t } from '@panova/framework/locales'
import { TriStateCheckbox } from '@panova/ui/components/ui-ext/tri-state-checkbox'
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { RadioGroup, RadioGroupItem } from '@panova/ui/components/ui/radio-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { h } from 'vue'

// 选择、序号、行拖拽三种系统列的定义，只生成列配置，不使用组合式 API

/** 选择系统列固定 id */
export const SELECTION_COLUMN_ID = '__select__'

/** 序号系统列固定 id */
export const INDEX_COLUMN_ID = '__index__'

/** 行拖拽系统列固定 id */
export const DRAG_COLUMN_ID = '__drag__'

/** 选择列的配置 */
export interface SelectionColumnOptions<TRow extends RowData = RowData> {
  /** 选择列 id，默认 __select__ */
  id?: string
  /** 选择模式，multiple 展示表头全选框，single 展示单选框 */
  mode?: 'single' | 'multiple'
  /** 不能选择时悬停显示的原因，返回空字符串或 undefined 时不显示；哪些行能选由表格的 enableRowSelection 决定 */
  disabledReason?: (row: TRow) => string | undefined
}

/** 序号列的配置 */
export interface IndexColumnOptions {
  /** 序号列 id，默认 __index__ */
  id?: string
  /** 序号列表头文案 */
  header?: string
  /** 分页状态；传入后序号会按页偏移累计 */
  pagination?: Ref<{ pageIndex: number, pageSize: number }>
}

/**
 * 生成多选表头的全选框，部分选中时展示半选态；可选与否沿用表格的 enableRowSelection，全选跳过不能选的行，当前页没有可选行时禁用
 *
 * @param context 表头参数，可从中读取当前页的选中状态
 * @returns 全选 Checkbox 节点
 */
function renderSelectAll<TRow extends RowData>(context: DataTableHeaderContext<TRow>) {
  const checked = context.table.getIsAllPageRowsSelected()
    ? true
    : context.table.getIsSomePageRowsSelected()
      ? 'indeterminate'
      : false

  return h(TriStateCheckbox, {
    'modelValue': checked,
    'class': 'mx-auto',
    'disabled': !context.table.getRowModel().rows.some(row => row.getCanSelect()),
    'onUpdate:modelValue': (value: boolean | 'indeterminate') => {
      context.table.toggleAllPageRowsSelected(value === true)
    },
    'aria-label': t('dataTable.selectAllRows'),
  })
}

/**
 * 生成单行选择框：单选时先清空再选中，保证同一时刻只有一行被选
 *
 * @param context 单元格参数，可从中读取当前行是否选中
 * @param mode 选择模式，single 渲染单选框，multiple 渲染 Checkbox
 * @param selectable 当前行能否选择
 * @returns 当前行的选择框节点
 */
function renderRowSelector<TRow extends RowData>(
  context: DataTableCellContext<TRow>,
  mode: 'single' | 'multiple',
  selectable: boolean,
): VNode {
  if (mode === 'single') {
    // 每个单元格是只含一项的单选组，选中状态由表格的行选择统一维护
    return h(RadioGroup, {
      'modelValue': context.row.getIsSelected()
        ? context.row.id
        : '',
      'class': 'w-fit mx-auto',
      'onUpdate:modelValue': () => {
        context.table.setRowSelection({})
        context.row.toggleSelected(true)
      },
    }, () => h(RadioGroupItem, {
      'value': context.row.id,
      'disabled': !selectable,
      'onClick': (event: Event) => event.stopPropagation(),
      'aria-label': t('dataTable.selectRow'),
    }))
  }

  return h(Checkbox, {
    'modelValue': context.row.getIsSelected(),
    'class': 'mx-auto',
    'disabled': !selectable,
    'onUpdate:modelValue': (value: boolean | 'indeterminate') => {
      context.row.toggleSelected(value === true)
    },
    'onClick': (event: Event) => event.stopPropagation(),
    'aria-label': t('dataTable.selectRow'),
  })
}

/**
 * 给禁用的选择框包一层悬停提示；禁用的控件收不到指针事件，由外层可聚焦的容器触发
 *
 * @param selector 选择框节点
 * @param reason 不能选择的原因
 * @returns 带提示的节点
 */
function withDisabledReason(selector: VNode, reason: string): VNode {
  return h(Tooltip, null, () => [
    h(TooltipTrigger, { asChild: true }, () => h('span', { tabindex: 0, class: 'row-center mx-auto w-fit rounded-sm focus-ring' }, [selector])),
    h(TooltipContent, null, () => reason),
  ])
}

/**
 * 计算跨页序号，翻页后序号接着上一页累计而不是从 1 重新开始
 *
 * @param context 单元格参数，可从中读取当前行的下标
 * @param pagination 分页状态；不传时按当前页行号计算
 * @returns 从 1 开始的展示序号
 */
function getRowNumber<TRow extends RowData>(
  context: DataTableCellContext<TRow>,
  pagination?: Ref<{ pageIndex: number, pageSize: number }>,
) {
  const pageIndex = pagination?.value.pageIndex ?? 0

  const pageSize = pagination?.value.pageSize ?? context.table.getRowModel().rows.length

  return pageIndex * pageSize + context.row.index + 1
}

/**
 * 创建选择系统列，支持多选 Checkbox 与单选 RadioGroup 两种模式；不能选的行由表格的 enableRowSelection 决定，这里只负责禁用选择框并说明原因
 *
 * @param options 列 id、选择模式和禁用原因，见 {@link SelectionColumnOptions}
 * @returns 可直接放入列定义数组的选择列
 */
export function selectionColumn<TRow extends RowData>(
  options: SelectionColumnOptions<TRow> = {},
): DataTableColumn<TRow> {
  const mode = options.mode ?? 'multiple'

  const { disabledReason } = options

  /**
   * 渲染单元格的选择框，不能选择且有原因时加悬停提示
   *
   * @param context 单元格参数
   * @returns 选择框节点
   */
  function renderCell(context: DataTableCellContext<TRow>): VNode {
    const selectable = context.row.getCanSelect()

    const selector = renderRowSelector(context, mode, selectable)

    const reason = selectable
      ? undefined
      : disabledReason?.(context.row.original)

    return reason
      ? withDisabledReason(selector, reason)
      : selector
  }

  return {
    id: options.id ?? SELECTION_COLUMN_ID,
    header: mode === 'multiple'
      ? renderSelectAll
      : '',
    enableSorting: false,
    enableHiding: false,
    size: 40,
    minSize: 40,
    maxSize: 40,
    meta: {
      align: 'center',
      kind: 'selection',
      label: t('dataTable.selection'),
    },
    cell: renderCell,
  }
}

/**
 * 创建序号系统列
 *
 * @param options 列 id、表头文案与分页状态，见 {@link IndexColumnOptions}
 * @returns 可直接放入列定义数组的序号列
 */
export function indexColumn<TRow extends RowData>(
  options: IndexColumnOptions = {},
): DataTableColumn<TRow> {
  return {
    id: options.id ?? INDEX_COLUMN_ID,
    header: options.header ?? t('common.index'),
    enableSorting: false,
    enableHiding: false,
    size: 56,
    minSize: 48,
    maxSize: 64,
    meta: {
      align: 'center',
      kind: 'index',
      label: options.header ?? t('common.index'),
    },
    cell: context => getRowNumber(context, options.pagination),
  }
}

/**
 * 创建行拖拽把手系统列，单元格渲染抓握图标并标记 `data-row-drag` 供拖拽库识别
 *
 * @returns 可直接放入列定义数组的拖拽把手列
 */
export function rowDragColumn<TRow extends RowData>(): DataTableColumn<TRow> {
  return {
    id: DRAG_COLUMN_ID,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: 28,
    minSize: 28,
    maxSize: 28,
    meta: {
      kind: 'drag',
      align: 'center',
    },
    header: () => null,
    cell: () =>
      h('span', {
        'class': 'row-inline size-5 cursor-grab justify-center active:cursor-grabbing',
        'data-row-drag': '',
      }, [
        h(GripVertical, {
          'class': 'size-4 text-muted-foreground',
          'aria-hidden': 'true',
        }),
      ]),
  }
}

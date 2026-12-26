<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { CSSProperties, HTMLAttributes } from 'vue'
import type { DataTableBodySlots, DataTableDensity, DataTableHeaderInstance, DataTableInstance, DataTableRowInstance, DataTableVirtualScrollConfig } from '../types'
import { LoadFailure, LoadingBar } from '@panova/framework/components/feedback'
import { useRootFontSize } from '@panova/framework/composables/useTheme'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { cn } from '@panova/ui/lib/cn'
import { useElementSize, useScroll } from '@vueuse/core'
import { defu } from 'defu'
import { omit } from 'es-toolkit'
import { computed, ref, toRef, useSlots, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useKeyboardNavigation } from '../composables/useKeyboardNavigation'
import { provideTableContext } from '../composables/useTableContext'
import { distributeColumnWidths } from '../utils/column-width'
import { DENSITY_PRESETS } from '../utils/density'
import { getSlotNamesByPrefix } from '../utils/slot'
import DataTableBody from './DataTableBody.vue'
import DataTableFooter from './DataTableFooter.vue'
import DataTableHeader from './DataTableHeader.vue'

// 数据表格 table 元素封装
defineOptions({ name: 'DataTableTable' })

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  emptyText: '',
  showFooter: true,
  enableKeyboardNavigation: false,
  bordered: true,
  striped: false,
  size: 'md',
  virtualScroll: false,
  enableRowDrag: false,
  enableRowContextMenu: true,
  enableColumnDrag: false,
})

const emit = defineEmits<{
  /** 点击数据行时回传行模型与鼠标事件 */
  (e: 'rowClick', row: DataTableRowInstance<TRow>, event: MouseEvent): void
  /** 键盘激活数据行时回传行模型 */
  (e: 'rowActivate', row: DataTableRowInstance<TRow>): void
  /** 行拖拽完成后回传原始数据顺序 */
  (e: 'update:rowOrder', rows: TRow[]): void
}>()

/** 业务列可覆盖正文、表头、页脚与展开行内容 */
defineSlots<DataTableBodySlots<TRow> & {
  /** 按列 ID 覆盖表头 */
  [K in `header-${string}`]?: (props: { header: DataTableHeaderInstance<TRow> }) => unknown
} & {
  /** 按列 ID 覆盖页脚，传入当前页原始行 */
  [K in `footer-${string}`]?: (props: { header: DataTableHeaderInstance<TRow>, rows: TRow[] }) => unknown
}>()

interface Props {
  /** TanStack Table 实例，作为表头、正文与页脚的唯一状态来源 */
  table: DataTableInstance<TRow>
  /** 是否正在加载；没有数据时显示骨架行，已有数据时显示顶部进度条并淡化旧数据 */
  loading?: boolean
  /** 空数据文案；未传时由 body 组件显示通用文案 */
  emptyText?: string
  /** 是否渲染页脚区域 */
  showFooter?: boolean
  /** 是否启用整表键盘导航 */
  enableKeyboardNavigation?: boolean
  /** 是否启用表格边框 */
  bordered?: boolean
  /** 是否启用斑马纹 */
  striped?: boolean
  /** 表格密度，会影响表头、正文和页脚尺寸 */
  size?: DataTableDensity
  /** 虚拟滚动配置，允许用 boolean 快速开关 */
  virtualScroll?: boolean | Partial<DataTableVirtualScrollConfig>
  /** 是否启用行拖拽 */
  enableRowDrag?: boolean
  /** 是否启用列头拖拽 */
  enableColumnDrag?: boolean
  /** 是否启用行右键菜单 */
  enableRowContextMenu?: boolean
  /** 页面用 @refresh 传入的加载方法；传入时右键菜单才显示刷新项 */
  onRefresh?: () => unknown
  /**
   * 双击数据行时的回调；传入即启用行双击（可用 `@row-dblclick`，
   * 按权限控制时写 `:on-row-dblclick="条件 ? fn : undefined"`）
   */
  onRowDblclick?: (row: DataTableRowInstance<TRow>, event: MouseEvent) => void
  /**
   * 行级双击开关；返回 `false` 时忽略该行双击，未传时所有行均允许双击
   */
  canRowDblclick?: (row: DataTableRowInstance<TRow>) => boolean
  /** 滚动容器额外 class */
  class?: HTMLAttributes['class']
  /** 指定长文本列吸收剩余宽度，短字段保持配置宽度；未传沿用原布局 */
  fillColumn?: string
}

const { t } = useI18n()

const slots = useSlots()

/** 表格的横纵滚动容器 */
const scrollRef = ref<Nullable<HTMLElement>>(null)

/** 当前行模型中的行数 */
const rowCount = computed(() => props.table.getRowModel().rows.length)

/** 首次加载失败时显示重试按钮，刷新失败时保留表格 */
const query = computed(() => props.table.options.meta?.serverQuery?.())

/** 记录每行当前展开的详情列；通用 `expanded-row` 不写入这里 */
const activeDetailColumn = ref<Record<string, string>>({})

/**
 * 判断列是否有对应的详情插槽
 * slots 不是响应式对象，每次调用时重新读取插槽名，缓存快照会漏掉条件插槽的变化
 * @param columnId 要判断详情插槽的列 ID
 */
function hasColumnDetailSlot(columnId: string) {
  return columnId !== 'row' && !!slots[`expanded-${columnId}`]
}

// 表格全部收起后清除详情列记录
watch(
  () => props.table.atoms.expanded?.get(),
  (expanded) => {
    if (expanded !== true && !Object.keys(expanded ?? {}).length)
      activeDetailColumn.value = {}
  },
)

/** 表格键盘导航及行激活逻辑 */
const keyboard = useKeyboardNavigation({
  enabled: () => props.enableKeyboardNavigation,
  table: props.table,
  // 按回车键时，把当前行交给外部处理
  onActivate: (rowIndex) => {
    const row = props.table.getRowModel().rows[rowIndex]

    if (row) {
      emit('rowActivate', row)
    }
  },
})

provideTableContext({
  bordered: toRef(() => props.bordered),
  striped: toRef(() => props.striped),
  size: toRef(() => props.size),
  enableRowContextMenu: toRef(() => props.enableRowContextMenu),
  showRefresh: toRef(() => props.onRefresh != null),
  focusedRowIndex: toRef(() => props.enableKeyboardNavigation
    ? keyboard.focusedRowIndex.value
    : -1),
  focusedColumnId: toRef(() => props.enableKeyboardNavigation ? keyboard.focusedColumnId.value : undefined),
  refresh: () => void props.onRefresh?.(),
  hasDetailSlot: hasColumnDetailSlot,
  getActiveDetailColumn: rowId => activeDetailColumn.value[rowId],
  toggleExpandedRow: (row, columnId) => {
    // 同列再次点击时收起
    if (activeDetailColumn.value[row.id] === columnId) {
      activeDetailColumn.value = omit(activeDetailColumn.value, [row.id])
      row.toggleExpanded(false)
      return
    }
    // 点击另一列时切换详情
    activeDetailColumn.value = { ...activeDetailColumn.value, [row.id]: columnId }
    row.toggleExpanded(true)
  },
})

/** 已有数据时重新加载：顶部显示进度条、旧数据淡化，首次加载由表格主体显示骨架行 */
const isReloading = computed(() => props.loading && rowCount.value > 0)

/** 加载完成且无数据时显示空态 */
const isEmpty = computed(() => !props.loading && rowCount.value === 0)

/** 根字号，随界面尺寸偏好变化 */
const rootFontSize = useRootFontSize()

/** 当前密度与根字号下的虚拟行估计高度（px），首屏滚动条长度据此计算，实际高度由 measureElement 修正 */
const estimatedRowSize = computed(() => Math.round(DENSITY_PRESETS[props.size].estimatedRowRem * rootFontSize.value) + 1)

/** 合并显式配置与默认值的虚拟滚动参数 */
const effectiveVirtualScroll = computed<DataTableVirtualScrollConfig>(() => {
  const customConfig = typeof props.virtualScroll === 'object'
    ? props.virtualScroll
    : undefined

  const mergedConfig = defu(customConfig, {
    gt: 50,
    estimatedSize: estimatedRowSize.value,
    overscan: 10,
  })

  return {
    enabled: typeof props.virtualScroll === 'boolean'
      ? props.virtualScroll
      : mergedConfig.enabled ?? false,
    gt: mergedConfig.gt,
    estimatedSize: mergedConfig.estimatedSize,
    overscan: mergedConfig.overscan,
  }
})

/** 启用键盘导航时才绑定容器事件 */
const keyboardListeners = computed(() =>
  props.enableKeyboardNavigation
    ? {
        focus: keyboard.handleContainerFocus,
        keydown: keyboard.handleKeydown,
      }
    : {},
)

/** 滚动容器的可用宽度 */
const { width: viewportWidth } = useElementSize(scrollRef)

/** 可见列在当前视口内的宽度分配 */
const columnLayout = computed(() => distributeColumnWidths(
  props.table.getVisibleLeafColumns().map(column => ({
    id: column.id,
    size: column.getSize(),
  })),
  viewportWidth.value,
  props.fillColumn,
))

/** 列宽或可见范围变化后，即使没有滚动也要更新固定列的边缘提示 */
const { arrivedState, measure } = useScroll(scrollRef)

watch([
  viewportWidth,
  () => columnLayout.value.total,
], measure, { flush: 'post' })

/** 传给表格节点的宽高 CSS 变量 */
const tableStyle = computed<CSSProperties & Record<`--${string}`, string>>(() => ({
  '--data-table-width': `${columnLayout.value.total}px`,
  '--data-table-height': isEmpty.value ? '100%' : 'auto',
}))

/**
 * 转发数据行双击事件，按整表回调与行级条件双重过滤
 * @param row 被双击的行实例
 * @param event 原始鼠标双击事件
 */
function handleRowDblclick(row: DataTableRowInstance<TRow>, event: MouseEvent) {
  if (!props.onRowDblclick)
    return
  if (props.canRowDblclick && !props.canRowDblclick(row))
    return
  props.onRowDblclick(row, event)
}
</script>

<template>
  <!-- 表格本体：把表头、表体、底栏拼进可滚动的 table，加载时显示骨架行或顶部进度条 -->
  <div :data-tour="TOUR_ANCHOR.TABLE_CONTENT" :aria-busy="props.loading" :class="cn('relative col min-h-0 min-w-0 flex-1', props.class)">
    <LoadingBar v-if="isReloading" />
    <span v-else-if="props.loading" role="status" class="sr-only">{{ t('common.loading') }}</span>
    <LoadFailure
      v-if="query?.failed"
      :class="query.hasResult ? 'shrink-0' : 'm-auto'"
      :message="query.hasResult ? t('dataTable.refreshFailed') : t('dataTable.loadFailed')"
      @retry="query.retry"
    />

    <!-- 滚动容器：横竖滚动都在这一层 -->
    <div
      v-show="!query?.failed || query.hasResult"
      ref="scrollRef"
      :inert="props.loading"
      :tabindex="props.enableKeyboardNavigation ? 0 : undefined"
      :class="cn(
        'min-h-0 min-w-0 flex-1 overflow-auto outline-none',
        '[&_tbody]:transition-opacity [&_tbody]:duration-200',
        isReloading && '[&_tbody]:opacity-50 [&_tbody]:delay-150',
      )"
      v-on="keyboardListeners"
    >
      <table
        :data-more-left="!arrivedState.left || undefined"
        :data-more-right="!arrivedState.right || undefined"
        :style="tableStyle"
        :class="cn(
          'h-(--data-table-height) w-(--data-table-width) table-fixed caption-bottom border-separate border-spacing-0 text-sm',
          !props.fillColumn && 'min-w-full',
          props.bordered && '[&_td]:border-r [&_td]:border-b [&_td:last-child]:border-r-0 [&_th]:border-r [&_th]:border-b [&_th:last-child]:border-r-0',
        )"
      >
        <!-- 用 colgroup 固定每列宽度 -->
        <colgroup>
          <col
            v-for="column in props.table.getVisibleLeafColumns()"
            :key="column.id"
            class="w-(--data-table-column-width)"
            :style="{ '--data-table-column-width': `${columnLayout.widths[column.id]}px` }"
          >
        </colgroup>

        <DataTableHeader :table="props.table" :enable-column-drag="props.enableColumnDrag">
          <template
            v-for="name in getSlotNamesByPrefix(slots, 'header-')"
            :key="name"
            #[name]="slotProps"
          >
            <slot :name="name" v-bind="slotProps ?? {}" />
          </template>
        </DataTableHeader>

        <DataTableBody
          :table="props.table"
          :loading="props.loading"
          :empty-text="props.emptyText"
          :scroll-element="scrollRef"
          :virtual-config="effectiveVirtualScroll"
          :enable-row-drag="props.enableRowDrag"
          @row-click="(row, event) => emit('rowClick', row, event)"
          @row-dblclick="handleRowDblclick"
          @update:row-order="rows => emit('update:rowOrder', rows)"
        >
          <template #empty>
            <slot name="empty" />
          </template>
          <template
            v-for="name in getSlotNamesByPrefix(slots, 'expanded-')"
            :key="name"
            #[name]="slotProps"
          >
            <slot :name="name" v-bind="slotProps ?? {}" />
          </template>
          <template v-if="$slots['context-menu']" #context-menu="slotProps">
            <slot name="context-menu" v-bind="slotProps" />
          </template>
          <template
            v-for="name in getSlotNamesByPrefix(slots, 'cell-')"
            :key="name"
            #[name]="slotProps"
          >
            <slot :name="name" v-bind="slotProps ?? {}" />
          </template>
        </DataTableBody>

        <DataTableFooter v-if="props.showFooter" :table="props.table">
          <template
            v-for="name in getSlotNamesByPrefix(slots, 'footer-')"
            :key="name"
            #[name]="slotProps"
          >
            <slot :name="name" v-bind="slotProps ?? {}" />
          </template>
        </DataTableFooter>
      </table>
    </div>
  </div>
</template>

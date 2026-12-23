<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { DataTableColumnInstance, DataTableInstance } from '../types'
import { Columns3, GripVertical, RotateCw } from '@lucide/vue'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { VueDraggable } from '@panova/ui/components/ui-ext/draggable'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from '@panova/ui/components/ui/popover'
import { Separator } from '@panova/ui/components/ui/separator'
import { Switch } from '@panova/ui/components/ui/switch'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useTimeoutFn } from '@vueuse/core'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getColumnLabel, isBusinessColumn } from '../utils/column'
import { mergeReorderedColumns } from '../utils/column-order'
import { DRAG_COLUMN_ID } from '../utils/system-column'

// 数据表格列显示切换
defineOptions({ name: 'DataTableColumnToggle' })

const props = defineProps<Props>()

interface Props {
  /** TanStack Table 实例，列显隐与列顺序通过该实例更新 */
  table: DataTableInstance<TRow>
}

const { t } = useI18n()

/** 列拖拽过程中暂停用表格列序覆盖弹层里的临时顺序 */
const {
  state: isDraggingColumn,
  setTrue: startDraggingColumn,
  setFalse: stopDraggingColumn,
} = useBoolean()

/** 重置布局按钮的短暂旋转，时长与工具栏刷新相同 */
const { isPending: resetting, start: startResetFeedback } = useTimeoutFn(() => {}, 400, { immediate: false })

/** 列设置列表，排除拖拽把手列并保留其他系统列 */
const columns = computed(() =>
  props.table
    .getAllLeafColumns()
    .filter(column => column.id !== DRAG_COLUMN_ID && column.columnDef.meta?.kind !== 'drag'),
)

/** 弹层内可拖拽的列顺序 */
const draggableColumns = shallowRef<DataTableColumnInstance<TRow>[]>([])

watch(columns, (next) => {
  if (isDraggingColumn.value)
    return
  draggableColumns.value = next.slice()
}, { immediate: true })

/**
 * 判断列是否允许在设置弹层内排序
 *
 * @param column 要检查的表格列
 * @returns 允许排序返回 true，否则返回 false
 */
function isReorderable(column: DataTableColumnInstance<TRow>) {
  return isBusinessColumn(column) && !column.getIsPinned()
}

/** 重置列宽、列顺序与列显隐到初始布局，并播放与工具栏刷新相同的短旋转 */
function handleResetLayout() {
  props.table.resetColumnSizing()
  props.table.resetColumnOrder()
  props.table.resetColumnVisibility()
  startResetFeedback()
}

/**
 * 判断列宽输入是否可用
 * 只有业务列且允许调整宽度时才开放输入
 *
 * @param column 待检查的列
 * @returns 列宽可编辑时返回 true
 */
function canEditWidth(column: DataTableColumnInstance<TRow>) {
  return isBusinessColumn(column) && column.getCanResize()
}

/**
 * 提交用户输入的列宽
 * 宽度会限制在最小值和最大值之间，在 change（失焦或回车）时写回
 *
 * @param column 目标列
 * @param event 数字输入框触发的 change 事件
 */
function handleWidthCommit(column: DataTableColumnInstance<TRow>, event: Event) {
  if (!(event.currentTarget instanceof HTMLInputElement)) {
    return
  }

  const raw = Number(event.currentTarget.value)

  if (!Number.isFinite(raw)) {
    return
  }

  const min = column.columnDef.minSize ?? 20

  const max = column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER

  const next = Math.min(Math.max(Math.round(raw), min), max)

  props.table.setColumnSizing(prev => ({ ...prev, [column.id]: next }))
}

/** 将可排序列的新顺序合并回完整列序列 */
function handleReorder() {
  const allLeafIds = props.table.getAllLeafColumns().map(column => column.id)

  const reorderableIds = draggableColumns.value
    .filter(column => isReorderable(column))
    .map(column => column.id)

  const reorderableSet = new Set(reorderableIds)

  stopDraggingColumn()
  props.table.setColumnOrder(
    mergeReorderedColumns(allLeafIds, reorderableIds, id => reorderableSet.has(id)),
  )
}
</script>

<template>
  <!-- 列设置：弹层里拖拽调整列顺序、开关切换每列显隐 -->
  <Popover>
    <PopoverAnchor as="span" :data-tour="TOUR_ANCHOR.TABLE_COLUMNS" class="inline-flex">
      <Tooltip>
        <TooltipTrigger as-child>
          <PopoverTrigger as-child>
            <ActionIconButton
              :label="t('dataTable.columnSettings')"
              :tight="false"
              :tooltip="false"
              variant="outline"
            >
              <Columns3 aria-hidden="true" />
            </ActionIconButton>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{{ t('dataTable.columnSettings') }}</TooltipContent>
      </Tooltip>
    </PopoverAnchor>

    <PopoverContent align="end" class="w-72 p-0">
      <!-- 标题和重置按钮 -->
      <div class="row-between gap-tight px-base py-tight">
        <span class="text-sm font-medium">{{ t('dataTable.columnVisibilityOrder') }}</span>
        <ActionIconButton
          :label="t('dataTable.resetLayout')"
          :disabled="resetting"
          class="shrink-0 text-muted-foreground hover:text-foreground"
          @click="handleResetLayout"
        >
          <RotateCw :class="resetting && 'motion-safe:animate-spin'" aria-hidden="true" />
        </ActionIconButton>
      </div>
      <Separator />
      <!-- 可拖拽排序的列清单，每行一个显隐开关 -->
      <VueDraggable
        v-model="draggableColumns"
        :animation="150"
        handle="[data-column-drag]"
        filter="[data-column-fixed]"
        :prevent-on-filter="false"
        class="col max-h-72 gap-1 overflow-auto p-1"
        @start="startDraggingColumn"
        @end="handleReorder"
      >
        <div
          v-for="column in draggableColumns"
          :key="column.id"
          :data-column-fixed="isReorderable(column) ? undefined : ''"
          :class="cn(
            'option-row min-h-control-spacious',
            isReorderable(column) ? 'hover:bg-accent' : 'opacity-60',
          )"
        >
          <GripVertical
            v-if="isReorderable(column)"
            data-column-drag
            class="size-3.5 shrink-0 cursor-grab text-muted-foreground/60 active:cursor-grabbing"
            aria-hidden="true"
          />
          <span v-else class="inline-block size-3.5 shrink-0" aria-hidden="true" />
          <Switch
            :model-value="column.getIsVisible()"
            :disabled="!column.getCanHide()"
            :aria-label="getColumnLabel(column)"
            @update:model-value="(value: boolean) => column.toggleVisibility(value)"
            @click.stop
          />
          <span class="min-w-0 flex-1 truncate">
            {{ getColumnLabel(column) }}
          </span>
          <!-- 业务列支持直接输入列宽 -->
          <TextInput
            v-if="canEditWidth(column)"
            :model-value="column.getSize()"
            type="number"
            :clearable="false"
            :min="column.columnDef.minSize ?? 20"
            class="w-16 shrink-0"
            input-class="px-tight"
            :aria-label="t('dataTable.columnWidth')"
            @change="(event: Event) => handleWidthCommit(column, event)"
          />
        </div>
      </VueDraggable>
    </PopoverContent>
  </Popover>
</template>

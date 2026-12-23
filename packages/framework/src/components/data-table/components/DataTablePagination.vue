<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { HTMLAttributes, VNode } from 'vue'
import type { DataTableInstance } from '../types'
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Maximize, Minimize } from '@lucide/vue'
import { PageNumberInput } from '@panova/framework/components/page'
import { SERVER_PAGE_SIZES } from '@panova/framework/constants'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@panova/ui/components/ui/select'
import { Separator } from '@panova/ui/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { Comment, computed, Fragment, inject, isVNode, Text } from 'vue'
import { useI18n } from 'vue-i18n'
import { mergePageSizeOptions } from '../utils/server-pagination'
import { DATA_TABLE_MAXIMIZE_KEY } from '../utils/tokens'

// 数据表格分页器
defineOptions({ name: 'DataTablePagination' })

const props = withDefaults(defineProps<Props>(), {
  pageSizes: () => [...SERVER_PAGE_SIZES],
  loading: false,
})

/** 分页栏尾部扩展插槽 */
const slots = defineSlots<{
  /** 分页控件末尾的附加操作，如导出数据图标 */
  trailing?: () => unknown
}>()

interface Props {
  /** TanStack Table 实例 */
  table: DataTableInstance<TRow>
  /** 每页条数候选 */
  pageSizes?: number[]
  /** 请求中禁用翻页，避免重复点击叠加请求 */
  loading?: boolean
  /** 分页器根节点额外 class */
  class?: HTMLAttributes['class']
}

const { t } = useI18n()

/** 表格区域全屏状态由上层提供 */
const maximizeContext = inject(DATA_TABLE_MAXIMIZE_KEY, null)

/** TanStack Table 的当前分页状态 */
const state = computed(() => props.table.atoms.pagination.get())

/** 至少为一页的总页数 */
const pageCount = computed(() => Math.max(1, props.table.getPageCount()))

/** 服务端行数优先的总记录数 */
const total = computed(() => props.table.options.rowCount ?? props.table.getPrePaginatedRowModel().rows.length)

/** 首次加载或查询失败时隐藏未知的总数，翻页时保留旧数据和分页控件 */
const showPagination = computed(() => {
  const query = props.table.options.meta?.serverQuery?.()

  return !query || query.hasResult || (props.loading && total.value > 0)
})

/** 表格的 pageIndex 从 0 开始，输入框给用户看的页码从 1 开始，加 1 换算 */
const pageNo = computed(() => state.value.pageIndex + 1)

/** 当前每页记录数 */
const pageSize = computed(() => state.value.pageSize)

/** 保留当前页大小的可选档位 */
const visiblePageSizes = computed(() => mergePageSizeOptions(props.pageSizes, pageSize.value))

/** 加载期间禁用上一页 */
const canPrev = computed(() => !props.loading && props.table.getCanPreviousPage())

/** 加载期间禁用下一页 */
const canNext = computed(() => !props.loading && props.table.getCanNextPage())

/** 下拉框只接收字符串，这里在字符串和分页条数之间转换 */
const pageSizeModel = computed({
  get: () => String(pageSize.value),
  set: value => props.table.setPageSize(Number(value)),
})

/**
 * 跳到输入框里的页码
 *
 * @param value 输入框的页码，从 1 开始
 */
function goToPage(value: number) {
  // 输入框的页码从 1 开始，减 1 换回表格的 pageIndex
  props.table.setPageIndex(value - 1)
}

/**
 * 判断节点数组里是否包含实际可见的节点
 *
 * @param nodes 插槽返回的节点数组
 * @returns 忽略注释和空白文本后仍有可见内容时返回 true
 */
function hasVisibleSlotNodes(nodes: readonly VNode[]): boolean {
  return nodes.some((node) => {
    if (node.type === Comment) {
      return false
    }
    if (node.type === Text) {
      return typeof node.children === 'string' && node.children.trim().length > 0
    }
    if (node.type === Fragment && Array.isArray(node.children)) {
      return hasVisibleSlotNodes(node.children.filter(isVNode))
    }
    return true
  })
}

/**
 * 尾部插槽没有可见内容时隐藏分隔线
 *
 * @returns 尾部插槽存在可见内容时返回 true
 */
function hasTrailingSlot(): boolean {
  const raw = slots.trailing?.()

  return Array.isArray(raw)
    ? hasVisibleSlotNodes(raw.filter(isVNode))
    : isVNode(raw)
      ? hasVisibleSlotNodes([raw])
      : false
}
</script>

<template>
  <!-- 表格分页栏：靠右显示总数、每页条数、页码和翻页按钮；空间不够时按组换行 -->
  <div :class="cn('row min-w-0 flex-wrap gap-x-loose gap-y-tight', props.class)">
    <!-- 总数、每页条数和翻页控件按分页组内规范用 gap-base，窄屏时翻页控件整组换到下一行 -->
    <div :data-tour="TOUR_ANCHOR.TABLE_PAGINATION" class="ml-auto row min-w-0 flex-wrap justify-end gap-base">
      <div v-if="showPagination" class="row gap-base">
        <span class="text-description-muted">
          {{ t('common.total', { total }) }}
        </span>

        <!-- 「条/页」并进下拉值，避免总数和独立的「每页」标签挨在一起读成一句 -->
        <Select v-model="pageSizeModel" :disabled="props.loading">
          <SelectTrigger size="sm" class="border-0 bg-transparent data-[size=sm]:h-control dark:bg-transparent dark:hover:bg-transparent">
            <SelectValue :placeholder="pageSizeModel">
              {{ t('dataTable.pageSize', { size: pageSizeModel }) }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup class="option-list">
              <SelectItem
                v-for="size in visiblePageSizes"
                :key="size"
                :value="String(size)"
                class="select-option-state"
              >
                {{ t('dataTable.pageSize', { size }) }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <!-- 翻页控件：页码块夹在上一页和下一页之间 -->
      <div class="row gap-1">
        <template v-if="showPagination">
          <ActionIconButton
            :tight="false"
            :tooltip="false"
            :label="t('dataTable.firstPage')"
            :disabled="!canPrev"
            @click="props.table.setPageIndex(0)"
          >
            <ChevronFirst aria-hidden="true" />
          </ActionIconButton>
          <ActionIconButton
            :tight="false"
            :tooltip="false"
            :label="t('common.previousPage')"
            :disabled="!canPrev"
            @click="props.table.previousPage()"
          >
            <ChevronLeft aria-hidden="true" />
          </ActionIconButton>
          <PageNumberInput
            class="h-control px-tight"
            :page="pageNo"
            :page-count="pageCount"
            :disabled="props.loading"
            @change="goToPage"
          />
          <ActionIconButton
            :tight="false"
            :tooltip="false"
            :label="t('common.nextPage')"
            :disabled="!canNext"
            @click="props.table.nextPage()"
          >
            <ChevronRight aria-hidden="true" />
          </ActionIconButton>
          <ActionIconButton
            :tight="false"
            :tooltip="false"
            :label="t('dataTable.lastPage')"
            :disabled="!canNext"
            @click="props.table.setPageIndex(pageCount - 1)"
          >
            <ChevronLast aria-hidden="true" />
          </ActionIconButton>
        </template>

        <Tooltip v-if="maximizeContext">
          <TooltipTrigger as-child>
            <ActionIconButton
              :data-tour="TOUR_ANCHOR.TABLE_MAXIMIZE"
              :tight="false"
              :tooltip="false"
              :label="maximizeContext.isMaximized.value ? t('common.exitFullscreen') : t('common.enterFullscreen')"
              :aria-pressed="maximizeContext.isMaximized.value"
              @click="maximizeContext.toggleMaximized()"
            >
              <Minimize v-if="maximizeContext.isMaximized.value" aria-hidden="true" />
              <Maximize v-else aria-hidden="true" />
            </ActionIconButton>
          </TooltipTrigger>
          <TooltipContent>
            {{ maximizeContext.isMaximized.value ? t('common.exitFullscreen') : t('common.enterFullscreen') }}
          </TooltipContent>
        </Tooltip>

        <template v-if="hasTrailingSlot()">
          <Separator orientation="vertical" class="mx-0.5 h-4!" />
          <slot name="trailing" />
        </template>
      </div>
    </div>
  </div>
</template>

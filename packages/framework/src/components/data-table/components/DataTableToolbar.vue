<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { VNode } from 'vue'
import type { TableFilterContext } from '../filter/types'
import type { DataTableInstance } from '../types'
import {
  ChevronsDownUp,
  ChevronsUpDown,
  Ellipsis,
  FunnelX,
  RotateCw,
  Search,
} from '@lucide/vue'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@panova/ui/components/ui/tooltip'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useViewport } from '@panova/utils/composables/useViewport'
import { createReusableTemplate, useTimeoutFn } from '@vueuse/core'
import { Comment, computed, Fragment, isVNode, nextTick, Text, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import TableFilterToolbar from '../filter/components/TableFilterToolbar.vue'
import DataTableColumnToggle from './DataTableColumnToggle.vue'

// 数据表格工具栏
defineOptions({ name: 'DataTableToolbar' })

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  showColumnToggle: true,
  showClearFilters: false,
  showToggleAllExpanded: false,
  showGlobalFilter: false,
  tableFilter: undefined,
})

const emit = defineEmits<{
  /** 同步页面维护的搜索词，不改写表格的本地筛选 */
  (e: 'update:search', value: string): void
  /** 按回车或清除搜索词后提交，实时过滤页面可以不监听 */
  (e: 'search'): void
}>()

/** 业务页面提供的附加操作按钮 */
const slots = defineSlots<{
  /** 业务页面补充的工具按钮 */
  actions?: () => unknown
  /** 右侧视图控制，位于刷新和列设置之前 */
  tools?: () => unknown
}>()

interface Props {
  /** 菜单树、分组列表可只传外部搜索词，表格专属工具需要 TanStack Table 实例 */
  table?: DataTableInstance<TRow>
  /** 刷新按钮 loading 状态 */
  loading?: boolean
  /** 是否展示列显隐/列顺序设置按钮 */
  showColumnToggle?: boolean
  /** 页面用 @refresh 传入的加载方法；传入时才显示刷新按钮 */
  onRefresh?: () => unknown
  /** 是否展示清空 TanStack 过滤按钮 */
  showClearFilters?: boolean
  /** 是否展示展开/折叠全部按钮 */
  showToggleAllExpanded?: boolean
  /** 是否显示全局筛选输入框 */
  showGlobalFilter?: boolean
  /** 自定义搜索词，传入后显示搜索框，筛选逻辑由页面负责 */
  search?: string
  /** 单字段搜索的字段名，用于输入提示和读屏名称 */
  searchLabel?: string
  /** 自定义搜索范围说明，优先于按字段名生成的提示 */
  searchPlaceholder?: string
  /** 自定义搜索框的最大字数，与后端查询参数的长度校验一致 */
  searchMaxlength?: number
  /** 开启表格筛选后，在右侧工具区显示视图与筛选设置 */
  tableFilter?: TableFilterContext
}

/** 当前表格行是否全部展开 */
const isAllExpanded = computed(() => props.table?.getIsAllRowsExpanded() ?? false)

const { t } = useI18n()

/** 小屏时收起过多的工具按钮 */
const { isMobile } = useViewport()

/** 自定义搜索和表格本地筛选共用同一个响应式入口 */
const showSearch = computed(() => props.search !== undefined || (props.table && props.showGlobalFilter))

/** 移动端搜索输入框的展开状态 */
const { state: searchOpen, toggle: toggleSearch, setFalse: closeSearch } = useBoolean()

/** 搜索输入框关联的稳定 ID */
const searchId = useId()

/** 展开后需要聚焦的搜索容器 */
const searchInput = useTemplateRef<HTMLDivElement>('searchInput')

/** 收起后需要恢复焦点的触发器 */
const searchTrigger = useTemplateRef<HTMLSpanElement>('searchTrigger')

/**
 * 统计插槽实际渲染的节点数，忽略注释与空白文本并展开片段
 *
 * @param nodes 插槽节点列表
 * @returns 实际可见的节点数
 */
function countSlotNodes(nodes: readonly VNode[]): number {
  let count = 0

  for (const node of nodes) {
    if (node.type === Comment) {
      continue
    }
    if (node.type === Text) {
      if (typeof node.children === 'string' && node.children.trim().length > 0) {
        count += 1
      }
      continue
    }
    if (node.type === Fragment && Array.isArray(node.children)) {
      count += countSlotNodes(node.children.filter(isVNode))
      continue
    }
    count += 1
  }
  return count
}

/**
 * 渲染时统计内置按钮和 tools 插槽中的操作，窄屏下按钮过多时折叠
 *
 * @returns 需要折叠次要工具按钮时返回 true
 */
function shouldCollapseTools(): boolean {
  if (!isMobile.value) {
    return false
  }

  const builtinCount = [
    showSearch.value,
    props.tableFilter != null,
    props.showClearFilters,
    props.showToggleAllExpanded,
    props.onRefresh != null,
    props.showColumnToggle,
  ].filter(Boolean).length

  const rawTools = slots.tools?.()

  const toolsCount = Array.isArray(rawTools)
    ? countSlotNodes(rawTools.filter(isVNode))
    : isVNode(rawTools)
      ? countSlotNodes([rawTools])
      : 0

  return builtinCount + toolsCount > 3
}

/** 折叠与展开共用的工具按钮组 */
const [DefineTools, ReuseTools] = createReusableTemplate()

/**
 * 切换移动端搜索框，展开后聚焦输入控件
 */
async function handleToggleSearch() {
  toggleSearch()
  if (searchOpen.value) {
    await nextTick()
    searchInput.value?.querySelector('input')?.focus()
  }
}

/** 收起输入框保留筛选值，清除仍由输入框或清空筛选执行 */
function handleCloseSearch() {
  closeSearch()
  searchTrigger.value?.querySelector('button')?.focus()
}

/** 快速响应时也让点击有可见反馈；只延长图标动画，不延迟数据更新 */
const { isPending: refreshFeedback, start: startRefreshFeedback } = useTimeoutFn(() => {}, 400, { immediate: false })

/** 请求加载与短暂动画合并后的刷新状态 */
const refreshBusy = computed(() => props.loading || refreshFeedback.value)

/**
 * 播放短暂刷新反馈并调用页面传入的加载方法
 */
function handleRefresh() {
  if (refreshBusy.value) {
    return
  }
  startRefreshFeedback()
  void props.onRefresh?.()
}

/** 外部搜索词优先；未传入时使用表格自身的本地筛选 */
const searchModel = computed({
  get: () => props.search ?? String(props.table?.atoms.globalFilter.get() ?? ''),
  set: (value: string | number) => {
    if (props.search !== undefined) {
      emit('update:search', String(value))
      return
    }
    props.table?.setGlobalFilter(String(value))
  },
})

/** 服务端分页时，工具栏的本地筛选只能匹配当前页 */
const searchPlaceholderText = computed(() => {
  if (props.searchPlaceholder != null || props.searchLabel)
    return props.searchPlaceholder
  return props.search === undefined && props.table?.options.meta?.serverQuery
    ? t('dataTable.currentPageFilter')
    : t('dataTable.globalFilterPlaceholder')
})

/** 搜索按钮和输入框使用同一名称，显式隐藏占位文字时仍可读 */
const searchLabel = computed(() => props.searchLabel || searchPlaceholderText.value || t('common.search'))

/**
 * 输入法确认候选字时不提交查询
 * @param event 输入框的键盘事件
 */
function handleSearchSubmit(event: KeyboardEvent) {
  if (!event.isComposing) {
    emit('search')
  }
}

/** 先同步空搜索词再通知页面，避免清除时仍用旧条件查询 */
function handleClearSearch() {
  searchModel.value = ''
  emit('search')
}

/** 清空表格列过滤和全局过滤，不影响外部搜索条件 */
function handleClearFilters() {
  if (!props.table)
    return
  props.table.resetColumnFilters()
  props.table.resetGlobalFilter()
  toast.success(t('dataTable.filtersCleared'))
}

/** 在全部展开和全部折叠之间切换当前表格行 */
function handleToggleAllExpanded() {
  props.table?.toggleAllRowsExpanded(!isAllExpanded.value)
}
</script>

<template>
  <DefineTools>
    <Tooltip v-if="props.showClearFilters">
      <TooltipTrigger as-child>
        <ActionIconButton
          :label="t('dataTable.clearFilters')"
          :tight="false"
          :tooltip="false"
          variant="outline"
          @click="handleClearFilters"
        >
          <FunnelX aria-hidden="true" />
        </ActionIconButton>
      </TooltipTrigger>
      <TooltipContent>{{ t('dataTable.clearFilters') }}</TooltipContent>
    </Tooltip>
    <Tooltip v-if="props.showToggleAllExpanded">
      <TooltipTrigger as-child>
        <ActionIconButton
          :label="isAllExpanded ? t('common.collapseAll') : t('common.expandAll')"
          :tight="false"
          :tooltip="false"
          variant="outline"
          @click="handleToggleAllExpanded"
        >
          <ChevronsDownUp v-if="isAllExpanded" aria-hidden="true" />
          <ChevronsUpDown v-else aria-hidden="true" />
        </ActionIconButton>
      </TooltipTrigger>
      <TooltipContent>{{ isAllExpanded ? t('common.collapseAll') : t('common.expandAll') }}</TooltipContent>
    </Tooltip>
    <DataTableColumnToggle v-if="props.table && props.showColumnToggle" :table="props.table" />
  </DefineTools>

  <div class="row flex-wrap gap-tight">
    <div class="row min-w-0 flex-auto flex-wrap gap-tight">
      <slot name="actions" />
    </div>

    <!-- 桌面端搜索与工具按钮一起换行并靠右；移动端展开的搜索框仍独占一行 -->
    <div :class="isMobile ? 'contents' : 'ml-auto row shrink-0 gap-tight'">
      <div
        v-if="showSearch"
        v-show="!isMobile || searchOpen"
        :id="searchId"
        ref="searchInput"
        :data-tour="TOUR_ANCHOR.TABLE_SEARCH"
        :class="isMobile ? 'order-last w-full' : 'w-56'"
        @keydown.esc="isMobile && handleCloseSearch()"
      >
        <TextInput
          v-model="searchModel"
          :maxlength="props.searchMaxlength"
          :placeholder="searchPlaceholderText"
          :aria-label="searchLabel"
          enterkeyhint="search"
          @keydown.enter="handleSearchSubmit"
          @clear="handleClearSearch"
        >
          <template #prefix>
            <Search class="size-4 text-muted-foreground" aria-hidden="true" />
          </template>
        </TextInput>
      </div>

      <div class="ml-auto row shrink-0 gap-tight empty:hidden">
        <span v-if="showSearch && isMobile" ref="searchTrigger" class="row">
          <Tooltip>
            <TooltipTrigger as-child>
              <ActionIconButton
                :label="searchLabel"
                :tight="false"
                :tooltip="false"
                variant="outline"
                :aria-pressed="searchOpen || searchModel.length > 0"
                :aria-expanded="searchOpen"
                :aria-controls="searchOpen ? searchId : undefined"
                :class="(searchOpen || searchModel.length > 0) && 'bg-selection text-selection-foreground hover:bg-selection hover:text-selection-foreground dark:bg-selection dark:hover:bg-selection'"
                @click="handleToggleSearch"
              >
                <Search aria-hidden="true" />
              </ActionIconButton>
            </TooltipTrigger>
            <TooltipContent>{{ searchLabel }}</TooltipContent>
          </Tooltip>
        </span>

        <TableFilterToolbar v-if="props.tableFilter != null" :ctx="props.tableFilter" />

        <slot name="tools" />

        <Tooltip v-if="props.onRefresh">
          <TooltipTrigger as-child>
            <ActionIconButton
              :label="t('dataTable.refresh')"
              :tight="false"
              :tooltip="false"
              variant="outline"
              :aria-busy="refreshBusy"
              :disabled="refreshBusy"
              @click="handleRefresh"
            >
              <RotateCw :class="refreshBusy && 'motion-safe:animate-spin'" aria-hidden="true" />
            </ActionIconButton>
          </TooltipTrigger>
          <TooltipContent>{{ t('dataTable.refresh') }}</TooltipContent>
        </Tooltip>

        <template v-if="props.table && (props.showClearFilters || props.showToggleAllExpanded || props.showColumnToggle)">
          <Popover v-if="shouldCollapseTools()">
            <Tooltip>
              <TooltipTrigger as-child>
                <PopoverTrigger as-child>
                  <ActionIconButton
                    :label="t('common.more')"
                    :tight="false"
                    :tooltip="false"
                    variant="outline"
                  >
                    <Ellipsis aria-hidden="true" />
                  </ActionIconButton>
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>{{ t('common.more') }}</TooltipContent>
            </Tooltip>
            <PopoverContent align="end" class="row w-auto gap-tight p-tight">
              <ReuseTools />
            </PopoverContent>
          </Popover>
          <div v-else class="row gap-tight">
            <ReuseTools />
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

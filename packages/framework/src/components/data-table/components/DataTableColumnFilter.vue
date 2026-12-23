<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { HTMLAttributes } from 'vue'
import type {
  DataTableColumnInstance,
  DataTableFilterOption,
  DataTableFilterValue,
  DataTableFilterVariant,
} from '../types'
import { Search, X } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Button } from '@panova/ui/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@panova/ui/components/ui/popover'
import { Separator } from '@panova/ui/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { isPresent } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DataTableOptionFilter from './filters/DataTableOptionFilter.vue'
import DataTableRangeFilter from './filters/DataTableRangeFilter.vue'
import DataTableTextFilter from './filters/DataTableTextFilter.vue'

// 数据表格列筛选器
defineOptions({ name: 'DataTableColumnFilter' })

const props = defineProps<Props>()

interface Props {
  /** 当前过滤列实例 */
  column: DataTableColumnInstance<TRow>
  /** 过滤按钮额外 class */
  class?: HTMLAttributes['class']
}

const { t } = useI18n()

/** 筛选弹层的开关状态 */
const { state: popoverOpen, setValue: setPopoverOpen } = useBoolean()

/** 列配置决定文本、范围或选项筛选器 */
const filterVariant = computed<DataTableFilterVariant>(() => props.column.columnDef.meta?.filterVariant ?? 'text')

/** 当前列的已应用筛选值 */
const currentFilterValue = computed(() => props.column.getFilterValue())

/** 显式配置优先，否则从列值生成可选项 */
const filterOptions = computed<DataTableFilterOption[]>(() => {
  const definedOptions = props.column.columnDef.meta?.filterOptions

  if (definedOptions?.length) {
    return definedOptions
  }

  return Array.from(props.column.getFacetedUniqueValues().keys())
    .map((value) => {
      if (isFilterValue(value)) {
        return {
          label: String(value),
          value,
        }
      }
      return null
    })
    .filter((item): item is DataTableFilterOption => item !== null)
})

/** 列配置优先的输入提示 */
const filterPlaceholder = computed(() => props.column.columnDef.meta?.filterPlaceholder ?? t('dataTable.filter'))

/** 把当前列值转换为文本输入值 */
const textFilterValue = computed(() => {
  const value = currentFilterValue.value

  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : ''
})

/** 选项筛选当前选中的值，没有选中时为空集合 */
const selectedValues = computed<ReadonlySet<DataTableFilterValue>>(() =>
  new Set(isFilterValue(currentFilterValue.value)
    ? [currentFilterValue.value]
    : []),
)

/** 范围筛选当前的起止值 */
const rangeFilterValue = computed(() =>
  Array.isArray(currentFilterValue.value)
    ? currentFilterValue.value
    : undefined,
)

/** 当前列是否有有效筛选条件 */
const hasActiveFilter = computed(() => {
  const value = currentFilterValue.value

  if (value == null || value === '')
    return false

  // 数组型过滤值只要包含有效项即视为激活状态
  return Array.isArray(value)
    ? value.some(isPresent)
    : true
})

/**
 * 过滤选项的值只收 string / number / boolean 这几种简单类型
 *
 * @param value 当前输入或选择的值
 * @returns 是否为过滤选项支持的简单类型
 */
function isFilterValue(value: unknown): value is DataTableFilterValue {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
}

/**
 * 文本过滤器：输入空字符串就当没有过滤条件
 *
 * @param value 当前输入或选择的值
 */
function setTextFilter(value: string) {
  props.column.setFilterValue(value.length > 0
    ? value
    : undefined)
}

/**
 * 选中选项；再次点击当前值时清空过滤
 *
 * @param value 点击的选项值
 */
function toggleValue(value: DataTableFilterValue) {
  props.column.setFilterValue(selectedValues.value.has(value)
    ? undefined
    : value)
}

/** 清空当前列过滤值 */
function handleClearFilter() {
  props.column.setFilterValue(undefined)
}
</script>

<template>
  <!-- 表头列筛选：点击放大镜打开筛选框，并按列类型切换筛选器 -->
  <Popover :open="popoverOpen" @update:open="setPopoverOpen">
    <Tooltip>
      <TooltipTrigger as-child>
        <PopoverTrigger as-child>
          <ActionIconButton
            :label="t('dataTable.filter')"
            :tooltip="false"
            :aria-pressed="hasActiveFilter"
            :data-active="hasActiveFilter ? 'true' : undefined"
            :class="cn(
              hasActiveFilter
                ? 'text-primary'
                : 'text-muted-foreground opacity-70 hover:opacity-100 focus-visible:opacity-100',
              props.class,
            )"
            @click.stop
          >
            <Search aria-hidden="true" />
          </ActionIconButton>
        </PopoverTrigger>
      </TooltipTrigger>
      <TooltipContent>{{ t('dataTable.filter') }}</TooltipContent>
    </Tooltip>

    <PopoverContent align="center" class="w-56 p-tight">
      <!-- 按列类型渲染对应的筛选器 -->
      <DataTableTextFilter
        v-if="filterVariant === 'text' || filterVariant === 'date'"
        :model-value="textFilterValue"
        :placeholder="filterPlaceholder"
        :input-type="filterVariant"
        @update:model-value="setTextFilter"
      />
      <!-- 范围筛选器已校验过数值，上下限都没填时回传 undefined，即清除条件 -->
      <DataTableRangeFilter
        v-else-if="filterVariant === 'range'"
        :model-value="rangeFilterValue"
        @update:model-value="value => props.column.setFilterValue(value)"
      />
      <DataTableOptionFilter
        v-else
        :options="filterOptions"
        :selected-values="selectedValues"
        @toggle="toggleValue"
      />

      <!-- 有筛选值时才显示清除按钮 -->
      <template v-if="hasActiveFilter">
        <Separator class="my-tight" />
        <Button type="button" variant="ghost" size="sm" class="w-full" @click="handleClearFilter">
          <X class="size-3.5" aria-hidden="true" />
          {{ t('dataTable.clearFilter') }}
        </Button>
      </template>
    </PopoverContent>
  </Popover>
</template>

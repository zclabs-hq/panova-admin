<script setup lang="ts">
import type { TaskErrorResult } from '@panova/framework/service/api'
import { Search } from '@lucide/vue'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { cn } from '@panova/ui/lib/cn'
import { DISPLAY_META_SEPARATOR } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

// 按位置或原因筛选错误，最多显示前 30 条
defineOptions({ name: 'TaskErrorList' })

/** 异常明细列表入参 */
const props = withDefaults(defineProps<{
  /** 结构化异常明细数组 */
  errors: TaskErrorResult[]
  /** 列表容器最大高度，支持 CSS 长度值或 max-h-* 类名 */
  maxHeight?: string
  /** 紧凑模式：隐藏筛选输入框，仅展示精简提示 */
  compact?: boolean
}>(), {
  compact: false,
})

/** 一次最多显示的异常条数 */
const MAX_DISPLAY_ERRORS = 30

const { t } = useI18n()

/** 筛选关键词 */
const keyword = ref('')

/**
 * 根据文件名、页码和行号生成当前语言的错误位置
 *
 * @param error 单条异常明细
 * @returns 展示用的定位文本
 */
function formatLocation(error: TaskErrorResult): string {
  const parts: string[] = []

  if (error.file) {
    parts.push(error.file)
  }
  if (isPresent(error.page)) {
    parts.push(t('task.errors.pageNumber', { n: error.page }))
  }
  if (isPresent(error.row)) {
    parts.push(t('import.rowNumber', { n: error.row }))
  }
  return parts.length > 0
    ? parts.join(DISPLAY_META_SEPARATOR)
    : t('task.errors.wholeFile')
}

/** 为每条错误生成位置文本和行键 */
const normalizedRows = computed(() => props.errors.map((error, index) => ({
  key: `${index}-${error.file ?? ''}-${error.page ?? ''}-${error.row ?? ''}`,
  location: formatLocation(error),
  reason: error.reason,
})))

/** 按错误位置或原因筛选 */
const filteredRows = computed(() => {
  if (props.compact) {
    return normalizedRows.value
  }

  const term = keyword.value.trim().toLowerCase()

  if (!term) {
    return normalizedRows.value
  }
  return normalizedRows.value.filter(row =>
    row.location.toLowerCase().includes(term) || row.reason.toLowerCase().includes(term),
  )
})

/** 先筛选再截取前 30 条，紧凑模式直接取前 30 条 */
const visibleRows = computed(() => filteredRows.value.slice(0, MAX_DISPLAY_ERRORS))

/** 是否存在超出展示上限的异常明细 */
const truncated = computed(() => filteredRows.value.length > MAX_DISPLAY_ERRORS)

/** 最大高度类名：传入 Tailwind max-h-* 类时直接挂载 */
const maxHeightClass = computed(() => (props.maxHeight?.startsWith('max-h-')
  ? props.maxHeight
  : undefined))

/** 最大高度内联样式：传入 CSS 长度值时绑定动态 maxHeight */
const maxHeightStyle = computed(() => (
  props.maxHeight && !props.maxHeight.startsWith('max-h-')
    ? { maxHeight: props.maxHeight }
    : undefined
))
</script>

<template>
  <div class="col min-w-0 gap-tight">
    <TextInput
      v-if="!props.compact"
      v-model="keyword"
      size="sm"
      :placeholder="t('task.errors.searchPlaceholder')"
      :aria-label="t('task.errors.searchPlaceholder')"
    >
      <template #prefix>
        <Search class="size-4 text-muted-foreground" aria-hidden="true" />
      </template>
    </TextInput>

    <div class="overflow-hidden rounded-md surface-raised">
      <div :class="cn('overflow-y-auto', maxHeightClass)" :style="maxHeightStyle">
        <p v-if="visibleRows.length === 0" class="p-base text-center text-description-muted">
          {{ t('task.errors.noMatch') }}
        </p>
        <ul v-else class="divide-y divide-border/60">
          <li
            v-for="row in visibleRows"
            :key="row.key"
            class="grid grid-cols-1 gap-x-base gap-y-0.5 px-base py-tight sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:items-baseline"
          >
            <span class="text-caption-muted wrap-anywhere">{{ row.location }}</span>
            <span class="text-sm break-words text-foreground">{{ row.reason }}</span>
          </li>
        </ul>
      </div>
    </div>

    <p v-if="!props.compact" class="text-caption-muted">
      {{ t('task.errors.limitHint', { count: MAX_DISPLAY_ERRORS }) }}
    </p>
    <p v-else-if="truncated" class="text-caption-muted">
      {{ t('task.errors.compactTruncatedHint', { count: MAX_DISPLAY_ERRORS, total: filteredRows.length }) }}
    </p>
  </div>
</template>

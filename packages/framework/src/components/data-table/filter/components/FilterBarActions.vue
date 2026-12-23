<script setup lang="ts">
import { ChevronDown, ChevronUp, RotateCcw, Search } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { TONE_CLASS } from '@panova/ui/lib/tone'
import { useViewport } from '@panova/utils/composables/useViewport'
import { useI18n } from 'vue-i18n'

// 筛选栏右侧的按钮区：窄屏的展开收起，以及搜索和重置，基础档和 custom 档共用
defineOptions({ name: 'FilterBarActions' })

const props = withDefaults(defineProps<{
  /** 窄屏字段超过默认数量时显示展开按钮 */
  collapsible?: boolean
  /** 超出默认数量的字段是否已展开 */
  expanded?: boolean
  /** 收起的字段里已填写的条件数，大于 0 时显示在展开按钮上 */
  hiddenCount?: number
  /** 没有可重置的条件时禁用重置 */
  resetDisabled?: boolean
}>(), {
  collapsible: false,
  expanded: false,
  hiddenCount: 0,
  resetDisabled: false,
})

const emit = defineEmits<{
  /** 切换展开或收起 */
  toggle: []
  /** 应用当前筛选 */
  search: []
  /** 恢复默认筛选 */
  reset: []
}>()

/** 窄屏时放在展开按钮前的操作 */
defineSlots<{
  /** 窄屏左侧的附加操作，如添加条件 */
  default?: () => unknown
}>()

const { t } = useI18n()

/** 筛选栏在 md 以下单列排列，展开按钮和附加操作靠左，搜索重置靠右 */
const { isMobile: isNarrow } = useViewport()
</script>

<template>
  <div class="row max-w-full flex-wrap justify-end gap-tight max-md:w-full md:ml-auto">
    <div v-if="isNarrow" class="mr-auto row gap-tight">
      <slot />
      <Button
        v-if="props.collapsible"
        type="button"
        variant="ghost"
        size="sm"
        :aria-expanded="props.expanded"
        @click="emit('toggle')"
      >
        {{ props.expanded ? t('dataTable.collapse') : t('dataTable.expand') }}
        <span
          v-if="props.hiddenCount > 0"
          class="row-inline min-w-4 justify-center rounded-sm px-1 text-xs"
          :class="TONE_CLASS.muted"
        >{{ props.hiddenCount }}</span>
        <ChevronUp v-if="props.expanded" class="size-4" aria-hidden="true" />
        <ChevronDown v-else class="size-4" aria-hidden="true" />
      </Button>
    </div>
    <Button type="button" size="sm" @click="emit('search')">
      <Search data-icon="inline-start" aria-hidden="true" />
      {{ t('common.search') }}
    </Button>
    <Button
      type="button"
      variant="outline"
      size="sm"
      :disabled="props.resetDisabled"
      @click="emit('reset')"
    >
      <RotateCcw data-icon="inline-start" aria-hidden="true" />
      {{ t('common.reset') }}
    </Button>
  </div>
</template>

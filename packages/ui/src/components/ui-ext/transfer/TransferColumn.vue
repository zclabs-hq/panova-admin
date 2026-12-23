<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Search } from '@lucide/vue'
import { cn } from '@panova/ui/lib/cn'
import { useI18n } from 'vue-i18n'
import { TextInput } from '../input'

// 穿梭框的一栏：标题和计数、搜索框，列表为空时显示空态
defineOptions({ name: 'TransferColumn' })

const props = defineProps<{
  /** 栏标题 */
  title?: string
  /** 标题后括号里的计数 */
  count: number
  /** 列表为空时显示空态，不渲染默认插槽 */
  empty: boolean
  /** 搜索框占位文字，默认使用通用文案 */
  searchPlaceholder?: string
  /** 整栏的额外样式类，通常用来控制最小高度 */
  class?: HTMLAttributes['class']
}>()

/** 标题右侧的操作和选项列表 */
defineSlots<{
  /** 标题右侧的批量操作按钮 */
  actions?: () => unknown
  /** 选项行 */
  default?: () => unknown
}>()

/** 本栏的搜索词，由穿梭框按它过滤本栏选项 */
const keyword = defineModel<string>('keyword', { required: true })

const { t } = useI18n()
</script>

<template>
  <section :class="cn('transfer-column', props.class)">
    <header class="transfer-column-header">
      <div class="row-between flex-wrap gap-tight">
        <span class="row-inline gap-1 text-title-compact">
          {{ props.title }}
          <span class="text-caption-muted">({{ props.count }})</span>
        </span>
        <slot name="actions" />
      </div>
      <TextInput v-model="keyword" :placeholder="props.searchPlaceholder ?? t('common.search')">
        <template #prefix>
          <Search class="size-3.5" />
        </template>
      </TextInput>
    </header>
    <div class="scroll-y-fill p-tight">
      <div v-if="props.empty" class="state-fill-muted h-full min-h-40">
        {{ t('common.empty') }}
      </div>
      <div v-else class="option-list">
        <slot />
      </div>
    </div>
  </section>
</template>

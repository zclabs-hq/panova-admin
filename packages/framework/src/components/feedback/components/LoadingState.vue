<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'
import { useI18n } from 'vue-i18n'
import { injectContentReady } from '../composables/useContentReady'

// 内容首次加载时显示骨架占位，用于抽屉、弹窗或页面的内容区域
defineOptions({ name: 'LoadingState' })

const props = withDefaults(defineProps<Props>(), {
  kind: 'list',
  rows: 5,
  columns: 1,
})

/** 骨架布局：`list` 是列表、时间线等逐行内容，`form` 是表单字段或标签加取值的详情 */
type LoadingStateKind = 'list' | 'form'

interface Props {
  /** 按即将显示的内容选择骨架布局 */
  kind?: LoadingStateKind
  /** 骨架行数 */
  rows?: number
  /** `form` 布局的栅格列数，与 FormGrid 一致，窄屏始终单列 */
  columns?: 1 | 2
  /** 追加到骨架容器的样式类 */
  class?: HTMLAttributes['class']
}

const { t } = useI18n()

// 在 FormDialog 里时登记一处加载，弹窗等这里换成真实内容再显示
injectContentReady()

/** 骨架条使用不同宽度，模拟各行内容的长度 */
const BAR_WIDTHS = [
  'w-3/4',
  'w-1/2',
  'w-5/6',
  'w-2/3',
  'w-2/5',
]

/**
 * 取第几行骨架条的宽度
 * @param index 行序号，从 1 开始
 * @returns 宽度工具类
 */
function getBarWidth(index: number) {
  return BAR_WIDTHS[(index - 1) % BAR_WIDTHS.length]
}
</script>

<template>
  <div
    role="status"
    :class="cn(
      props.kind === 'form'
        ? cn('grid grid-cols-1 gap-base', props.columns === 2 && 'md:grid-cols-2')
        : 'col gap-base',
      props.class,
    )"
  >
    <span class="sr-only">{{ t('common.loading') }}</span>
    <template v-if="props.kind === 'form'">
      <!-- 字段：短标签条加一整行控件条 -->
      <div v-for="index in props.rows" :key="index" aria-hidden="true" class="col gap-tight">
        <div class="h-3.5 w-20 skeleton-bar" />
        <div class="h-control w-full skeleton-bar" />
      </div>
    </template>
    <template v-else>
      <!-- 列表行：前面一个小方块，后面一条长短不一的文字条 -->
      <div v-for="index in props.rows" :key="index" aria-hidden="true" class="row gap-tight">
        <div class="size-4 shrink-0 skeleton-bar" />
        <div :class="cn('h-3.5 skeleton-bar', getBarWidth(index))" />
      </div>
    </template>
  </div>
</template>

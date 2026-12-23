<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Label } from '@panova/ui/components/ui/label'
import { cn } from '@panova/ui/lib/cn'
import ReadonlyBadge from './ReadonlyBadge.vue'

// 偏好和系统设置的字段行，左侧标题与说明，右侧控件
defineOptions({ name: 'PreferenceFieldRow' })

const props = withDefaults(defineProps<{
  /** 字段标题 */
  label: string
  /** 标题下方的说明 */
  description?: string
  /** 字段对当前身份只读时，标题旁显示「只读」标记 */
  readonly?: boolean
  /** 作为上一行的子项缩进一档 */
  child?: boolean
  /** 标题关联的控件 id，传入后点击标题会聚焦控件 */
  labelFor?: string
  /** 说明的 id，供控件的 aria-describedby 引用 */
  descriptionId?: string
  /** 附加到行容器的样式类 */
  class?: HTMLAttributes['class']
}>(), {
  description: '',
  readonly: false,
  child: false,
  labelFor: '',
  descriptionId: undefined,
})

/** 控件放在默认插槽，说明里需要键帽等标记时用 description 插槽 */
defineSlots<{
  /** 右侧控件 */
  default?: () => unknown
  /** 替换说明文字 */
  description?: () => unknown
}>()
</script>

<template>
  <div class="@container min-w-0">
    <!-- 开关行的说明占用剩余宽度；其他控件按容器宽度分配列数，必要时上下排列 -->
    <div
      :class="cn(
        'grid min-h-12 grid-cols-12 items-center gap-x-base gap-y-tight py-tight [&:has([role=switch])]:grid-cols-[minmax(0,1fr)_auto] [&:has([role=switch])>div]:col-auto',
        props.class,
      )"
    >
      <div
        :class="cn(
          'col-span-12 col min-w-0 gap-0.5 @sm:col-span-5 @5xl:col-span-4',
          props.child && 'pl-loose',
        )"
      >
        <div class="row gap-tight">
          <Label v-if="props.labelFor" :for="props.labelFor" class="leading-normal">
            {{ props.label }}
          </Label>
          <span v-else class="text-sm font-medium">{{ props.label }}</span>
          <ReadonlyBadge v-if="props.readonly" />
        </div>
        <p v-if="$slots.description || props.description" :id="props.descriptionId" class="text-caption-muted">
          <slot name="description">
            {{ props.description }}
          </slot>
        </p>
      </div>
      <div class="col-span-12 row min-w-0 justify-end @sm:col-span-7 @3xl:col-span-4 @3xl:col-start-9 @5xl:col-span-3 @5xl:col-start-10 [&>*]:max-w-full">
        <slot />
      </div>
    </div>
  </div>
</template>

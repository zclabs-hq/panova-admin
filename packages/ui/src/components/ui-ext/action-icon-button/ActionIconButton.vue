<script setup lang="ts">
import type { ButtonVariants } from '@panova/ui/components/ui/button'
import { LoaderCircle } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'

// 以按钮作为唯一根节点，调用方的条件渲染、事件修饰符和原生提示直接作用于按钮
defineOptions({ name: 'ActionIconButton' })

const props = withDefaults(defineProps<{
  /** 图标按钮的无障碍名称，默认也作为悬停提示 */
  label: string
  /** 是否将名称显示为原生悬停提示 */
  tooltip?: boolean
  /** 紧凑按钮配 size-3.5 图标；常规表单行传 false，配 size-4 图标 */
  tight?: boolean
  /** 禁止点击当前动作 */
  disabled?: boolean
  /** 执行中显示转圈图标并禁止重复点击 */
  loading?: boolean
  /** 按钮视觉变体；destructive 统一渲染为轻量危险操作，不使用实心红底 */
  variant?: ButtonVariants['variant']
}>(), {
  tooltip: true,
  tight: true,
  disabled: false,
  loading: false,
  variant: 'ghost',
})

/** 按钮里的图标 */
defineSlots<{
  /** 图标，执行中替换为转圈图标 */
  default?: () => unknown
}>()
</script>

<template>
  <Button
    type="button"
    size="icon"
    :variant="props.variant === 'destructive' ? 'ghost' : props.variant"
    :aria-label="props.label"
    :title="props.tooltip ? props.label : undefined"
    :aria-busy="props.loading ? true : undefined"
    :disabled="props.disabled || props.loading"
    :class="[
      props.tight ? 'size-control-tight p-0 [&>svg]:size-3.5!' : 'size-control p-0 [&>svg]:size-4!',
      props.tight && props.variant === 'ghost' && 'table-icon-action',
      props.variant === 'destructive' && (props.tight ? 'size-control-tight! danger-action-state p-0!' : 'danger-action-state'),
    ]"
  >
    <LoaderCircle v-if="props.loading" class="animate-spin motion-reduce:animate-none" />
    <slot v-else />
  </Button>
</template>

<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { X } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 所有可清除控件共用这个按钮，只负责统一视觉与阻止父级触发
defineOptions({ name: 'ClearTrigger' })

const props = withDefaults(defineProps<{
  /** 是否参与普通布局；InputGroup 的 addon 使用 inline */
  inline?: boolean
  /** 末尾是否还有下拉箭头、加载图标等固定图标 */
  trailingIcon?: boolean
  /** 禁止当前清除操作 */
  disabled?: boolean
  /** 调整按钮位置 */
  class?: HTMLAttributes['class']
}>(), {
  inline: false,
  trailingIcon: false,
})

const emit = defineEmits<{
  /** 用户点击清除按钮 */
  clear: []
}>()

const { t } = useI18n()

/** 普通控件绝对定位，InputGroup addon 内使用静态定位 */
const positionClass = computed(() =>
  props.inline
    ? 'static'
    : props.trailingIcon
      ? 'absolute top-1/2 right-control -translate-y-1/2'
      : 'absolute top-1/2 right-tight -translate-y-1/2',
)

/**
 * 阻止清除动作触发展开、聚焦切换等父级行为
 * @param e 清除按钮的原始点击事件
 */
function handleClear(e: MouseEvent) {
  e.preventDefault()
  e.stopPropagation()
  emit('clear')
}
</script>

<template>
  <Button
    data-clear-trigger
    type="button"
    variant="ghost"
    size="icon-sm"
    :aria-label="t('common.clear')"
    :disabled="props.disabled"
    :class="cn(
      'size-5 rounded-full p-0 text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-3',
      positionClass,
      props.class,
    )"
    @pointerdown.stop.prevent
    @click="handleClear"
  >
    <X />
  </Button>
</template>

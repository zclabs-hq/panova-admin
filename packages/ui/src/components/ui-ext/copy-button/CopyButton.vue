<script setup lang="ts">
import type { ButtonVariants } from '@panova/ui/components/ui/button'
import type { HTMLAttributes } from 'vue'
import { Check, Copy } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { useClipboard } from '@panova/ui/composables/useClipboard'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 一键复制，成功后在按钮上显示勾选和「已复制」，不弹全局 toast
defineOptions({ name: 'CopyButton' })

const props = withDefaults(defineProps<{
  /** 写入剪贴板的文本 */
  text?: Nullable<string>
  /** 复制动作的无障碍名称 */
  label?: string
  /** 成功后只换图标，不展开「已复制」；窄操作位使用 */
  iconOnly?: boolean
  /** 复制按钮的外观变体 */
  variant?: ButtonVariants['variant']
  /** 未显示成功文字时使用的按钮尺寸 */
  size?: ButtonVariants['size']
  /** 附加到复制按钮的样式类 */
  class?: HTMLAttributes['class']
}>(), {
  text: '',
  iconOnly: false,
  variant: 'ghost',
})

const { t } = useI18n()

/** 成功状态持续两秒，不弹全局提示 */
const { copy, copied } = useClipboard({ copiedDuring: 2000 })

/** 调用方可覆盖复制动作的无障碍名称 */
const actionLabel = computed(() => props.label ?? t('common.copy'))

/** 成功状态的可见文字与无障碍名称 */
const copiedLabel = computed(() => t('common.copied'))

/** 展开成功文字时改用较宽按钮，其余保持调用方尺寸 */
const buttonSize = computed(() => {
  if (copied.value && !props.iconOnly)
    return 'sm'
  return props.size ?? 'icon-sm'
})

/**
 * 复制当前文本，并挡住父级点击，避免折叠、选中等一并触发
 * @param event 复制按钮的原始点击事件
 */
function handleCopy(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  void copy(props.text, { successToast: false })
}
</script>

<template>
  <Button
    type="button"
    :variant="props.variant"
    :size="buttonSize"
    :class="cn(
      'shrink-0',
      copied && 'text-success hover:text-success',
      props.class,
    )"
    :aria-label="copied ? copiedLabel : actionLabel"
    :title="copied ? copiedLabel : actionLabel"
    aria-live="polite"
    @click="handleCopy"
  >
    <Check v-if="copied" class="size-3.5" />
    <Copy v-else class="size-3.5" />
    <span v-if="copied && !props.iconOnly">{{ copiedLabel }}</span>
  </Button>
</template>

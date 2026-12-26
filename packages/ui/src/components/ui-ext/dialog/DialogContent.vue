<script setup lang="ts">
import { X } from '@lucide/vue'
import { DialogContent as BaseDialogContent, DialogClose } from '@panova/ui/components/ui/dialog'
import { useI18n } from 'vue-i18n'

// 沿用弹窗的焦点管理和关闭行为，让关闭按钮的读屏名称跟随界面语言
defineOptions({ name: 'DialogContent' })

const props = withDefaults(defineProps<{
  /** 标题栏自带关闭操作时隐藏右上角的按钮 */
  showCloseButton?: boolean
}>(), { showCloseButton: true })

const { t } = useI18n()
</script>

<template>
  <BaseDialogContent :show-close-button="false">
    <slot />
    <DialogClose v-if="props.showCloseButton" :aria-label="t('common.close')">
      <X aria-hidden="true" />
    </DialogClose>
  </BaseDialogContent>
</template>

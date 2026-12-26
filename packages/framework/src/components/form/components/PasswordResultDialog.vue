<script setup lang="ts">
import type { Ref } from 'vue'
import { CopyButton } from '@panova/ui/components/ui-ext/copy-button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@panova/ui/components/ui-ext/dialog'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { DIALOG_WIDTH_CLASS } from '../composables/useFormOverlay'

// 一次性密码结果弹窗：展示后端生成的临时明文密码，可一键复制，标题和说明由调用方在 ctx 中给出
defineOptions({ name: 'PasswordResultDialog' })

const props = defineProps<{
  /** 临时密码、弹窗文案和关闭操作的受控上下文 */
  ctx: PasswordResultDialogContext
}>()

/** 展示一次性密码需要的全部状态与操作，由各业务 composable 组装 */
export interface PasswordResultDialogContext {
  open: Ref<boolean>
  password: Ref<string>
  title: Ref<string>
  description: Ref<string>
  close: () => void
}

const { t } = useI18n()

/** 弹层打开状态；关闭时调用 ctx.close 清理本次操作结果 */
const open = computed({
  get: () => props.ctx.open.value,
  set: (value) => {
    if (!value)
      props.ctx.close()
  },
})
</script>

<template>
  <!-- 密码结果弹窗：显示新密码，可一键复制 -->
  <Dialog v-model:open="open">
    <DialogContent :class="cn('dialog-close-trigger p-base', DIALOG_WIDTH_CLASS.sm)">
      <DialogHeader class="gap-tight text-left">
        <DialogTitle class="text-lg leading-snug">
          {{ props.ctx.title.value }}
        </DialogTitle>
        <DialogDescription class="text-sm">
          {{ props.ctx.description.value }}
        </DialogDescription>
      </DialogHeader>
      <div class="row gap-tight">
        <code class="row h-control flex-1 rounded bg-muted px-base font-mono text-sm select-all">{{ props.ctx.password.value }}</code>
        <CopyButton :text="props.ctx.password.value" class="h-control" />
      </div>
      <DialogFooter class="flex-row items-center justify-end gap-tight">
        <Button size="sm" @click="open = false">
          {{ t('common.confirm') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

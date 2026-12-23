<script setup lang="ts">
import { RefreshCw } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'

// 行为验证码下方的操作栏，右对齐，最右侧固定是“换一张”；其他按钮（如点选的“重新点击”）由默认插槽放在它前面
defineOptions({ name: 'CaptchaToolbar' })

const props = defineProps<{
  /** 正在加载或校验，期间禁用“换一张” */
  busy: boolean
}>()

const emit = defineEmits<{
  /** 换一张验证码 */
  refresh: []
}>()

const { t } = useI18n()
</script>

<template>
  <div class="row justify-end gap-tight">
    <slot />
    <Button type="button" variant="ghost" size="sm" :disabled="props.busy" @click="emit('refresh')">
      <RefreshCw class="size-4" aria-hidden="true" />
      {{ t('auth.captchaRefresh') }}
    </Button>
  </div>
</template>

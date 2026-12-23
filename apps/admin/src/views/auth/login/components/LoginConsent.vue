<script setup lang="ts">
import { Button } from '@panova/ui/components/ui/button'
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { Label } from '@panova/ui/components/ui/label'
import { useI18n } from 'vue-i18n'

// 展示协议勾选状态及条款、隐私内容入口
defineOptions({ name: 'LoginConsent' })

const props = defineProps<{
  /** 复选框 DOM 标识，用于关联标签 */
  checkboxId: string
  /** 当前是否同意登录协议 */
  modelValue: boolean
}>()

const emit = defineEmits<{
  /** 复选框的新状态；未确定状态由父级按未同意处理 */
  (event: 'update:modelValue', value: boolean | 'indeterminate'): void
  /** 需要展示的用户条款或隐私政策 */
  (event: 'openPolicy', type: 'terms' | 'privacy'): void
}>()

const { t } = useI18n()
</script>

<template>
  <div
    class="login-consent-row flex items-start gap-tight text-description-muted"
    :class="{ 'login-consent-attention': !props.modelValue }"
  >
    <Checkbox
      :id="props.checkboxId"
      :model-value="props.modelValue"
      class="mt-1 shrink-0"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <p class="text-description-muted leading-6">
      <Label :for="props.checkboxId" class="inline-flex cursor-pointer font-normal">
        {{ t('auth.privacyAgreePrefix') }}
      </Label>
      <Button
        type="button"
        variant="link"
        class="h-auto p-0 align-baseline font-normal text-foreground"
        aria-haspopup="dialog"
        @click="emit('openPolicy', 'terms')"
      >
        {{ t('auth.serviceTerms') }}
      </Button>
      {{ t('auth.privacyAgreeJoin') }}
      <Button
        type="button"
        variant="link"
        class="h-auto p-0 align-baseline font-normal text-foreground"
        aria-haspopup="dialog"
        @click="emit('openPolicy', 'privacy')"
      >
        {{ t('auth.privacyPolicy') }}
      </Button>
    </p>
  </div>
</template>

<style scoped>
/* 隔离出独立层叠上下文，让下方警示底色伪元素只压在本行内容之下、卡片背景之上 */
.login-consent-row {
  position: relative;
  isolation: isolate;
}

/* 未勾选协议时显示浅色警示背景，提示先同意再登录
   背景由伪元素承载，不改变行高和相邻间距 */
.login-consent-attention::before {
  position: absolute;
  inset: -0.25rem -0.4rem;
  z-index: -1;
  border-radius: var(--radius-md);
  background-color: color-mix(in oklab, var(--warning) 14%, transparent);
  content: '';
  animation: login-consent-glow 2.6s ease-in-out infinite;
}

@keyframes login-consent-glow {
  0%,
  100% {
    opacity: 0.4;
  }
  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .login-consent-attention::before {
    animation: none;
    opacity: 1;
  }
}
</style>

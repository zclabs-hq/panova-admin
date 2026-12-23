<script setup lang="ts">
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'

// 整页错误展示：显示错误码和说明，默认带返回首页和后退按钮
defineOptions({ name: 'ErrorState' })

const props = defineProps<{
  /** 错误码 */
  code: string
  /** 错误标题 */
  title: string
  /** 错误说明 */
  description: string
}>()

/** 不传操作时使用返回首页和后退按钮 */
defineSlots<{
  /** 说明下方的操作按钮 */
  actions?: () => unknown
}>()

const { t } = useI18n()

const { goHome, goBack } = useNavigation()
</script>

<template>
  <div class="row-center min-h-dvh bg-background p-shell">
    <div class="text-center">
      <h1 class="text-9xl font-bold text-foreground/10">
        {{ props.code }}
      </h1>
      <h2 class="mt-loose text-title-page">
        {{ props.title }}
      </h2>
      <p class="mt-tight text-description-muted">
        {{ props.description }}
      </p>
      <div class="mt-shell row-center gap-tight">
        <slot name="actions">
          <Button size="sm" @click="goHome()">
            {{ t('common.backToHome') }}
          </Button>
          <Button variant="outline" size="sm" @click="goBack()">
            {{ t('common.goBack') }}
          </Button>
        </slot>
      </div>
    </div>
  </div>
</template>

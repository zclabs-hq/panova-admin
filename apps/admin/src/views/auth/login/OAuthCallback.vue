<script setup lang="ts">
import { CircleCheck, LoaderCircle } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'
import { useOAuthCallback } from './composables/useOAuthCallback'

// 扫码平台回调页：核对 state 后完成扫码登录或绑定第三方账号，小窗口回调交回原页面后可直接关闭
defineOptions({ name: 'OAuthCallback' })

const { t } = useI18n()

/** 回调处理，返回页面提示用的平台名称及小窗口回传状态 */
const { platform, completedInOpener, closeWindow } = useOAuthCallback()
</script>

<template>
  <div class="row-center min-h-dvh bg-background px-shell text-foreground">
    <div role="status" class="col items-center gap-base text-center">
      <template v-if="completedInOpener">
        <CircleCheck class="size-8 text-success" aria-hidden="true" />
        <p class="text-description-muted">
          {{ t('auth.oauth.relayDone') }}
        </p>
        <Button type="button" variant="outline" size="sm" @click="closeWindow">
          {{ t('auth.oauth.closeWindow') }}
        </Button>
      </template>
      <template v-else>
        <LoaderCircle class="size-6 text-muted-foreground motion-safe:animate-spin" aria-hidden="true" />
        <p class="text-description-muted">
          {{ platform ? t('auth.oauth.completing', { platform }) : t('auth.oauth.completingGeneric') }}
        </p>
      </template>
    </div>
  </div>
</template>

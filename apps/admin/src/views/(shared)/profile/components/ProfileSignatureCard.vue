<script setup lang="ts">
import type { UseProfileSignatureReturn } from '../composables/useProfileSignature'
import { Info, PenLine } from '@lucide/vue'
import { ConfirmPopover } from '@panova/framework/components/form'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { useI18n } from 'vue-i18n'
import { SIGNATURE_PERMISSION } from '../shared'
import ProfileSectionCard from './ProfileSectionCard.vue'

// 审批设置里的我的签名：点阵底的签字卡显示当前签名、签名人和更新时间，操作放在标题右侧
defineOptions({ name: 'ProfileSignatureCard' })

const props = defineProps<{
  /** 签名的读取、保存和删除 */
  ctx: UseProfileSignatureReturn
  /** 签名人的显示名称 */
  signerName: string
}>()

const emit = defineEmits<{
  /** 打开手写签名弹窗 */
  draw: []
}>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()
</script>

<template>
  <ProfileSectionCard
    :title="t('page.profile.signature.title')"
    :description="t('page.profile.signature.desc')"
  >
    <template v-if="props.ctx.canManage.value" #actions>
      <Button
        v-if="authStore.hasPerm(SIGNATURE_PERMISSION)"
        type="button"
        variant="outline"
        size="sm"
        :disabled="props.ctx.loading.value"
        @click="emit('draw')"
      >
        <PenLine class="size-4" />
        {{ props.ctx.hasSignature.value ? t('page.profile.signature.redraw') : t('page.profile.signature.draw') }}
      </Button>
      <ConfirmPopover
        v-if="props.ctx.hasSignature.value && authStore.hasPerm(SIGNATURE_PERMISSION)"
        :message="t('page.profile.signature.removeConfirm')"
        :on-confirm="props.ctx.handleRemove"
      >
        <Button type="button" variant="ghost" size="sm" class="danger-action-state">
          {{ t('common.delete') }}
        </Button>
      </ConfirmPopover>
    </template>

    <div class="col gap-tight">
      <Skeleton v-if="props.ctx.loading.value" class="h-44 w-full max-w-md rounded-lg" />

      <!-- 签字卡：点阵底、签名线，下方是签名人和更新时间；签名图片为透明底，深色主题下反相显示 -->
      <figure
        v-else
        :aria-label="props.signerName"
        class="signature-card relative h-44 w-full max-w-md overflow-hidden rounded-lg border border-border"
      >
        <div v-if="props.ctx.hasSignature.value && props.ctx.imageUrl.value" class="absolute inset-x-base top-tight bottom-shell">
          <img
            :src="props.ctx.imageUrl.value"
            :alt="t('page.profile.signature.imageAlt', { name: props.signerName })"
            class="size-full object-contain signature-image"
          >
        </div>
        <p v-else class="absolute inset-x-base top-0 bottom-shell row-center text-description-muted">
          {{ t('page.profile.signature.empty') }}
        </p>
        <!-- 签名线，左端的叉号标出落笔位置 -->
        <div aria-hidden="true" class="absolute inset-x-base bottom-shell border-b border-border pb-1 text-sm leading-none text-muted-foreground/70">
          ×
        </div>
        <figcaption class="absolute inset-x-base bottom-tight row-between gap-tight text-caption-muted">
          <span class="truncate text-sm font-medium text-foreground">{{ props.signerName }}</span>
          <span v-if="props.ctx.hasSignature.value && props.ctx.signature.value?.updatedAt" class="shrink-0">
            {{ t('page.profile.signature.updatedAt', { time: formatDisplayDateTime(props.ctx.signature.value.updatedAt) }) }}
          </span>
        </figcaption>
      </figure>

      <p class="row gap-1 text-caption-muted">
        <Info class="size-3.5 shrink-0" />
        {{ t('page.profile.signature.note') }}
      </p>
    </div>
  </ProfileSectionCard>
</template>

<style scoped>
/* 签字卡的点阵底，颜色跟随主题的边框色 */
.signature-card {
  background-color: var(--background);
  background-image: radial-gradient(var(--border) 0.8px, transparent 0.9px);
  background-size: 0.875rem 0.875rem;
  background-position: 0.4375rem 0.4375rem;
}
</style>

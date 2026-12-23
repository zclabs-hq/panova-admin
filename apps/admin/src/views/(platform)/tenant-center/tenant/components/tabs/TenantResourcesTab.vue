<script setup lang="ts">
import type { UseTenantResourcesTabReturn } from '../../composables/useTenantResourcesTab'
import { RotateCcw, Save } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { TenantQuotaFields } from '@panova/framework/components/tenant-quota'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 资源配额：每项以卡片展示用量与额度配置，底部统一撤销和保存
defineOptions({ name: 'TenantResourcesTab' })

const props = defineProps<{
  /** 当前租户的额度草稿和操作 */
  ctx: UseTenantResourcesTabReturn
}>()

const { t } = useI18n()

/** 当前草稿中已单独覆写套餐默认值的配额项数量 */
const overrideCount = computed(() => Object.keys(props.ctx.draft.value).length)
</script>

<template>
  <section class="col h-full min-h-0 gap-base">
    <header class="row-between shrink-0 flex-wrap gap-base">
      <div class="col min-w-0 gap-1">
        <h2 class="text-title">
          {{ t('tenantQuota.title') }}
        </h2>
        <p class="text-description-muted">
          {{ props.ctx.tenant.value
            ? t('tenantQuota.allocationHint', { plan: props.ctx.tenant.value.planName })
            : '' }}
        </p>
      </div>
      <span
        v-if="props.ctx.tenant.value"
        class="shrink-0"
        :class="[
          BADGE_BASE_CLASS,
          overrideCount > 0 ? TONE_CLASS.primary : TONE_CLASS.muted,
        ]"
      >
        {{ overrideCount > 0
          ? t('tenantQuota.overrideSummary', { count: overrideCount })
          : t('tenantQuota.inheritSummary') }}
      </span>
    </header>

    <div class="scroll-y-fill">
      <LoadingState v-if="!props.ctx.tenant.value" kind="form" :rows="4" />
      <TenantQuotaFields
        v-else
        :model-value="props.ctx.draft.value"
        :defaults="props.ctx.defaults.value"
        :usage="props.ctx.tenant.value.usage ?? []"
        :disabled="props.ctx.disabled.value"
        @update:model-value="props.ctx.setDraft"
      />
    </div>

    <footer v-if="props.ctx.canEdit.value" class="row-between shrink-0 flex-wrap gap-base border-t pt-base">
      <p role="status" :class="cn('text-sm', props.ctx.dirty.value ? 'text-warning' : 'text-muted-foreground')">
        {{ props.ctx.dirty.value ? t('tenantQuota.unsaved') : t('tenantQuota.saved') }}
      </p>
      <div class="ml-auto row gap-tight">
        <Button size="sm" variant="outline" :disabled="!props.ctx.dirty.value || props.ctx.saving.value" @click="props.ctx.reset">
          <RotateCcw class="size-4" aria-hidden="true" />
          {{ t('tenantQuota.discard') }}
        </Button>
        <LoadingButton size="sm" :loading="props.ctx.saving.value" :disabled="!props.ctx.canSave.value" @click="props.ctx.save">
          <Save class="size-4" aria-hidden="true" />
          {{ t('common.save') }}
        </LoadingButton>
      </div>
    </footer>
  </section>
</template>

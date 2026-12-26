<script setup lang="ts">
import type { UseTenantUserImpersonateReturn } from '../composables/useTenantUserImpersonate'
import { ShieldExclamationPoint } from '@lucide/vue'
import { FormDialog, FormField } from '@panova/framework/components/form'
import { Textarea } from '@panova/ui/components/ui-ext/input'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'

// 代入租户用户弹窗：确认目标用户、填代入原因后开始
defineOptions({ name: 'TenantUserImpersonateDialog' })

const props = defineProps<{
  /** 代入目标、原因与提交状态 */
  ctx: UseTenantUserImpersonateReturn
}>()

const { t } = useI18n()

/** 将当前输入长度和后端允许的最大长度组合成表单右下角的字数提示 */
const reasonCounter = computed(() =>
  t('page.system.tenant.impersonateReasonCounter', {
    current: props.ctx.reason.value.length,
    max: props.ctx.reasonMaxLength,
  }),
)

/** 提取目标用户账号；目标资料尚未准备好时返回空字符串，避免渲染 undefined */
const targetAccount = computed(() => props.ctx.targetUser.value?.account ?? '')

/** 代入原因输入框的稳定 ID */
const formId = useId()
</script>

<template>
  <FormDialog
    :open="props.ctx.open.value"
    :title="t('page.system.tenant.impersonateTitle')"
    :description="t('page.system.tenant.impersonateDesc')"
    width="md"
    content-class="p-base"
    :loading="props.ctx.submitting.value"
    :ok-disabled="!props.ctx.canSubmit.value"
    :ok-text="t('page.system.tenant.startImpersonate')"
    @update:open="props.ctx.setOpen"
    @submit="props.ctx.submit"
  >
    <div class="col gap-base">
      <!-- 目标用户：姓名、账号 -->
      <div class="row-between min-w-0 gap-tight">
        <p class="shrink-0 text-sm leading-none font-medium">
          {{ t('page.system.tenant.impersonateTargetLabel') }}
        </p>
        <div class="row min-w-0 gap-tight rounded-md bg-muted/40 p-tight">
          <p class="truncate text-sm font-medium">
            {{ props.ctx.targetName.value }}
          </p>
          <p v-if="targetAccount" class="truncate text-right font-mono text-caption-muted">
            {{ targetAccount }}
          </p>
        </div>
      </div>

      <!-- 代入原因：可选预设原因或手动填写，显示字数 -->
      <div class="col gap-tight">
        <FormField
          :id="`${formId}-impersonate-reason`"
          :label="t('page.system.tenant.impersonateReason')"
          required
          :errors="props.ctx.reasonError.value"
        >
          <template #after-label>
            <span class="min-w-0 text-right text-label-muted">
              {{ t('page.system.tenant.impersonateReasonPresetLabel') }}
            </span>
          </template>
          <template #default="{ control }">
            <div class="grid grid-cols-2 gap-tight sm:grid-cols-4">
              <PlainButton
                v-for="preset in props.ctx.presetReasons.value"
                :key="preset.key"
                class="min-h-control-tight w-full rounded-md border px-tight py-1 text-center text-xs leading-snug transition-colors"
                :aria-pressed="props.ctx.reason.value === preset.label"
                :class="props.ctx.reason.value === preset.label
                  ? 'border-primary bg-selection font-medium text-selection-foreground'
                  : 'border-transparent bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground'"
                @click="props.ctx.applyPreset(preset.label)"
              >
                {{ preset.label }}
              </PlainButton>
            </div>
            <Textarea
              v-bind="control"
              :model-value="props.ctx.reason.value"
              :maxlength="props.ctx.reasonMaxLength"
              rows="5"
              class="min-h-32 resize-y text-sm leading-relaxed"
              :placeholder="t('page.system.tenant.impersonateReasonPlaceholder')"
              aria-describedby="impersonate-reason-meta impersonate-reason-warning"
              @update:model-value="props.ctx.setReason"
            />
            <div id="impersonate-reason-meta" class="flex items-start justify-between gap-tight text-caption-muted">
              <span class="min-w-0 text-sm leading-relaxed">{{ t('page.system.tenant.impersonateReasonHint') }}</span>
              <span class="shrink-0 font-mono">{{ reasonCounter }}</span>
            </div>
          </template>
        </FormField>

        <NoticeBar
          id="impersonate-reason-warning"
          role="note"
          tone="warning"
          variant="bordered"
          size="sm"
          class="flex items-start gap-tight"
        >
          <ShieldExclamationPoint aria-hidden="true" class="mt-px size-3.5 shrink-0" />
          <span class="min-w-0">{{ t('page.system.tenant.impersonateRiskHint') }}</span>
        </NoticeBar>
      </div>
    </div>
  </FormDialog>
</template>

<script setup lang="ts">
import type { UseJobLogPageReturn } from '../composables/useJobLogPage'
import { RotateCw } from '@lucide/vue'
import { FormSection, FormSheet } from '@panova/framework/components/form'
import { LogDetailField, LogFieldGrid } from '@panova/framework/components/log'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatJobLogDateTime, formatJobLogMessage } from '../shared'

// 日志详情及按行续读状态
defineOptions({ name: 'JobLogSheet' })

const props = defineProps<{
  /** 当前记录、内容及续读操作 */
  ctx: UseJobLogPageReturn
}>()

const { t } = useI18n()

/** 当前执行记录的基本信息 */
const row = computed(() => props.ctx.selected.value)

/** 调度说明先还原换行，避免直接显示原生 HTML 标记 */
const triggerMessage = computed(() => formatJobLogMessage(row.value?.triggerMsg))

/** 执行结果同样按纯文本显示，保留异常说明的换行 */
const handleMessage = computed(() => formatJobLogMessage(row.value?.handleMsg))
</script>

<template>
  <FormSheet
    :open="props.ctx.open.value"
    :title="t('page.job.readLog')"
    width="lg"
    hide-footer
    @update:open="value => { if (!value) props.ctx.handleCloseSheet() }"
  >
    <div class="col min-w-0 gap-loose">
      <FormSection :title="t('page.job.basic')" class="min-w-0">
        <LogFieldGrid>
          <LogDetailField :label="t('page.job.logId')">
            {{ row?.id }}
          </LogDetailField>
          <LogDetailField :label="t('page.job.task')">
            {{ row?.jobId }}
          </LogDetailField>
          <LogDetailField :label="t('page.job.triggerTime')">
            {{ formatJobLogDateTime(row?.triggerTime) }}
          </LogDetailField>
          <LogDetailField :label="t('page.job.handleTime')">
            {{ formatJobLogDateTime(row?.handleTime) }}
          </LogDetailField>
        </LogFieldGrid>
      </FormSection>
      <FormSection v-if="triggerMessage" :title="t('page.job.triggerResult')" class="min-w-0">
        <pre class="max-h-80 min-w-0 overflow-auto rounded-md border bg-muted/50 p-base font-sans text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap" tabindex="0">{{ triggerMessage }}</pre>
      </FormSection>
      <FormSection v-if="handleMessage" :title="t('page.job.handleResult')" class="min-w-0">
        <pre class="max-h-64 min-w-0 overflow-auto rounded-md border bg-muted/50 p-base font-sans text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap" tabindex="0">{{ handleMessage }}</pre>
      </FormSection>
      <FormSection :title="t('page.job.readLog')" class="min-w-0">
        <template #actions>
          <span v-if="props.ctx.readFailed.value" class="min-w-0 text-xs text-destructive" role="alert">{{ t('page.job.logReadFailed') }}</span>
          <span v-else-if="props.ctx.loading.value" class="min-w-0 text-caption-muted" role="status">{{ t('common.loading') }}</span>
          <span v-else-if="props.ctx.ended.value" class="min-w-0 text-caption-muted" role="status">{{ t('page.job.logComplete') }}</span>
          <ActionIconButton
            v-if="props.ctx.readFailed.value"
            :label="t('common.retry')"
            :loading="props.ctx.loading.value"
            @click="props.ctx.retryRead"
          >
            <RotateCw class="size-3.5" aria-hidden="true" />
          </ActionIconButton>
        </template>
        <pre v-if="props.ctx.content.value" class="max-h-[55vh] min-h-32 min-w-0 overflow-auto rounded-md border bg-muted p-base font-mono text-xs leading-relaxed wrap-anywhere whitespace-pre-wrap" tabindex="0">{{ props.ctx.content.value }}</pre>
        <p v-else-if="!props.ctx.loading.value" class="state-dashed-muted">
          {{ t('page.job.logEmpty') }}
        </p>
      </FormSection>
    </div>
  </FormSheet>
</template>

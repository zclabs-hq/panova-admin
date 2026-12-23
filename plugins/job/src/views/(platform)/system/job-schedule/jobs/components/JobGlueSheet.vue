<script setup lang="ts">
import type { JobTaskResult } from '#/service/api'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormField, FormGrid, FormSection, FormSheet } from '@panova/framework/components/form'
import { focusFirstInvalidField } from '@panova/framework/lib/form'
import { useAuthStore } from '@panova/framework/stores/auth'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Textarea } from '@panova/ui/components/ui/textarea'
import { cn } from '@panova/ui/lib/cn'
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatJobDateTime, jobDateTimeISO } from '../../shared'
import { useJobGlue } from '../composables/useJobGlue'

// 任务 GLUE 脚本编辑抽屉
defineOptions({ name: 'JobGlueSheet' })

const props = defineProps<{
  /** 源码抽屉是否打开 */
  open: boolean
  /** 当前任务 */
  job: JobTaskResult | null
}>()

const emit = defineEmits<{
  /** 抽屉开关变化 */
  'update:open': [value: boolean]
}>()

const { t } = useI18n()

/** 当前用户的权限状态 */
const auth = useAuthStore()

/** 抽屉的双向开关 */
const sheetOpen = computed({
  get: () => props.open,
  set: value => emit('update:open', value),
})

/** 源码字段与校验错误共用的表单作用域 */
const formId = useId()

/** 只读用户仍能查看源码和历史，保存按钮仅对有权用户显示 */
const canSave = computed(() => auth.hasPerm('job:glue:save'))

/** 源码与历史版本的读取、保存状态 */
const glue = useJobGlue(() => props.open, () => props.job)

/** 失败提交时聚焦当前抽屉的首个无效字段 */
async function handleSave() {
  const saved = await glue.save()

  if (!saved && (glue.sourceError.value || glue.remarkError.value))
    void focusFirstInvalidField(formId)
}
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :content-id="formId"
    :title="t('page.job.glue')"
    width="xl"
    :loading="glue.saving.value"
    :ok-disabled="glue.loading.value || glue.readFailed.value || !props.job"
    :hide-footer="!canSave"
    @submit="handleSave"
  >
    <div class="col gap-loose">
      <LoadingState v-if="glue.loading.value" :rows="6" />
      <NoticeBar v-if="glue.readFailed.value" tone="destructive" variant="bordered" class="row gap-base">
        <p role="alert" class="flex-1 text-sm text-destructive">
          {{ t('page.job.glueLoadFailed') }}
        </p>
        <LoadingButton variant="outline" size="sm" :loading="glue.loading.value" @click="glue.load()">
          {{ t('common.retry') }}
        </LoadingButton>
      </NoticeBar>
      <div class="grid min-w-0 gap-loose lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]">
        <FormGrid :columns="1">
          <FormField :id="`${formId}-glueRemark`" :label="t('page.job.glueRemark')" required :errors="glue.remarkError.value">
            <template #default="{ control }">
              <TextInput v-bind="control" :model-value="glue.remark.value" :readonly="!canSave || glue.readFailed.value" :disabled="glue.loading.value || glue.saving.value" @update:model-value="value => glue.updateRemark(String(value))" />
            </template>
          </FormField>
          <FormField :id="`${formId}-glueSource`" :label="t('page.job.glueSource')" required :errors="glue.sourceError.value">
            <template #default="{ control }">
              <Textarea v-bind="control" :model-value="glue.source.value" class="min-h-96 font-mono" :readonly="!canSave || glue.readFailed.value" :disabled="glue.loading.value || glue.saving.value" @update:model-value="value => glue.updateSource(String(value))" />
            </template>
          </FormField>
        </FormGrid>
        <FormSection v-if="auth.hasPerm('job:glue:history')" :title="t('page.job.glueHistory')">
          <div v-if="glue.history.value.length" class="col max-h-112 gap-tight overflow-y-auto">
            <PlainButton
              v-for="version in glue.history.value"
              :key="version.id"
              :disabled="glue.saving.value || glue.loading.value"
              :aria-pressed="glue.selectedVersionId.value === version.id"
              :class="cn('col min-w-0 gap-1 rounded-md border p-tight text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60', glue.selectedVersionId.value === version.id ? 'border-primary bg-selection text-selection-foreground' : 'hover:bg-accent')"
              @click="glue.selectVersion(version)"
            >
              <span class="truncate text-sm font-medium">{{ version.glueRemark }}</span>
              <time :datetime="jobDateTimeISO(version.updateTime)" class="text-caption-muted">{{ formatJobDateTime(version.updateTime) }}</time>
            </PlainButton>
          </div>
          <p v-else-if="!glue.loading.value && !glue.readFailed.value" class="text-description-muted">
            {{ t('common.empty') }}
          </p>
        </FormSection>
      </div>
    </div>
  </FormSheet>
</template>

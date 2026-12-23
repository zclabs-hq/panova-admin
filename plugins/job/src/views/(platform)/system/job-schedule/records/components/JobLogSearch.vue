<script setup lang="ts">
import type { JobLogSearchParams } from '#/service/api'
import type { UseJobLogPageReturn } from '../composables/useJobLogPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { InputGroupLabel, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { useI18n } from 'vue-i18n'
import { JOB_DICT_TYPE } from '#/enums'

// 执行记录的筛选控件
defineOptions({ name: 'JobLogSearch' })

const props = defineProps<{
  /** 执行记录分页和筛选状态 */
  ctx: UseJobLogPageReturn
}>()

const { t } = useI18n()

/** 执行结果字典 */
const logStatusDict = useDict(JOB_DICT_TYPE.JOB_LOG_STATUS)

/** 输入期间编辑的查询条件 */
const { searchParams } = props.ctx.table

/**
 * 修改搜索草稿；草稿只在整体替换时通知界面，逐个字段赋值会让下拉框选了不显示
 * @param patch 要修改的字段
 */
function updateDraft(patch: JobLogSearchParams) {
  searchParams.value = {
    ...searchParams.value,
    ...patch,
  }
}
</script>

<template>
  <DataTableFilter @search="props.ctx.handleSearch" @reset="props.ctx.handleReset">
    <InputGroup>
      <InputGroupLabel>{{ t('page.job.executor') }}</InputGroupLabel>
      <InputGroupSelect
        :model-value="searchParams.jobGroup"
        :options="props.ctx.scope.options.value"
        :clearable="false"
        :disabled="props.ctx.scope.loading.value || !props.ctx.scope.canQuery.value"
        :placeholder="t('fields.selectPlaceholder', { label: t('page.job.executor') })"
        :aria-label="t('page.job.executor')"
        @update:model-value="value => updateDraft({ jobGroup: Number(value) })"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.job.task') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.jobId ?? ''"
        type="number"
        :aria-label="t('page.job.task')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.job.task') })"
        @update:model-value="value => updateDraft({ jobId: value ? Number(value) : undefined })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('common.status') }}</InputGroupLabel>
      <InputGroupSelect
        :model-value="searchParams.logStatus"
        :options="logStatusDict.options.value"
        :aria-label="t('common.status')"
        :placeholder="t('fields.selectPlaceholder', { label: t('common.status') })"
        @update:model-value="value => updateDraft({ logStatus: value ? Number(value) : undefined })"
      />
    </InputGroup>
    <InputGroup class="xl:col-span-3">
      <InputGroupLabel>{{ t('page.job.triggerTime') }}</InputGroupLabel>
      <FormDateRangePicker
        :model-value="props.ctx.timeRange.value"
        value-kind="DATETIME"
        variant="group"
        :aria-label="t('page.job.triggerTime')"
        :placeholder="t('fields.selectPlaceholder', { label: t('page.job.triggerTime') })"
        @update:model-value="props.ctx.setTimeRange"
      />
    </InputGroup>
  </DataTableFilter>
</template>

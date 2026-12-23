<script setup lang="ts">
import type { JobTaskSearchParams } from '#/service/api'
import type { UseJobPageReturn } from '../composables/useJobPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { InputGroupLabel, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { useI18n } from 'vue-i18n'

// 任务搜索表单
defineOptions({ name: 'JobSearch' })

/** 筛选组件只修改草稿，搜索时再提交 */
const props = defineProps<{
  /** 任务查询、授权范围和操作回调 */
  ctx: UseJobPageReturn
}>()

const { t } = useI18n()

/** 任务搜索草稿由表格实例持有 */
const { searchParams } = props.ctx.table

/**
 * 修改搜索草稿；草稿只在整体替换时通知界面，逐个字段赋值会让下拉框选了不显示
 * @param patch 要修改的字段
 */
function updateDraft(patch: JobTaskSearchParams) {
  searchParams.value = {
    ...searchParams.value,
    ...patch,
  }
}
</script>

<template>
  <DataTableFilter @search="ctx.handleSearch" @reset="ctx.handleReset">
    <InputGroup class="xl:col-span-3">
      <InputGroupLabel>{{ t('page.job.executor') }}</InputGroupLabel>
      <InputGroupSelect
        :model-value="searchParams.jobGroup"
        :options="ctx.groupOptions.value"
        :clearable="false"
        :disabled="ctx.groupLoading.value"
        :aria-label="t('page.job.executor')"
        :placeholder="t('fields.selectPlaceholder', { label: t('page.job.executor') })"
        @update:model-value="value => updateDraft({ jobGroup: Number(value) })"
      />
    </InputGroup>
    <InputGroup class="xl:col-span-3">
      <InputGroupLabel>{{ t('page.job.jobName') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.name ?? ''"
        :aria-label="t('page.job.jobName')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.job.jobName') })"
        @update:model-value="value => updateDraft({ name: String(value) })"
        @enter="ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.job.handler') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.executorHandler ?? ''"
        :aria-label="t('page.job.handler')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.job.handler') })"
        @update:model-value="value => updateDraft({ executorHandler: String(value) })"
        @enter="ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.job.author') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.author ?? ''"
        :aria-label="t('page.job.author')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.job.author') })"
        @update:model-value="value => updateDraft({ author: String(value) })"
        @enter="ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('common.status') }}</InputGroupLabel>
      <InputGroupSelect
        :model-value="searchParams.triggerStatus ?? ''"
        :options="ctx.statusOptions.value"
        :aria-label="t('common.status')"
        :placeholder="t('fields.selectPlaceholder', { label: t('common.status') })"
        @update:model-value="value => updateDraft({ triggerStatus: value == null || value === '' ? undefined : Number(value) })"
      />
    </InputGroup>
  </DataTableFilter>
</template>

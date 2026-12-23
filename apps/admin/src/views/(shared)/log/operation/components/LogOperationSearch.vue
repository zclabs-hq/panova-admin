<script setup lang="ts">
import type { UseLogOperationPageReturn } from '../composables/useLogOperationPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { LOG_RANGE_PRESET_KEYS } from '@panova/framework/constants'
import { InputGroupLabel, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { useI18n } from 'vue-i18n'

// 操作日志的基础筛选；接口日志 ID 也固定显示，从接口日志关联跳转时自动填入
defineOptions({ name: 'LogOperationSearch' })

const props = defineProps<{
  /** 操作日志分页和筛选状态 */
  ctx: UseLogOperationPageReturn
}>()

const { t } = useI18n()

/** 输入期间编辑、尚未提交的查询条件 */
const { searchParams } = props.ctx
</script>

<template>
  <DataTableFilter @search="props.ctx.handleSearch" @reset="props.ctx.handleReset">
    <InputGroup>
      <InputGroupLabel>{{ t('page.log.operation.bizNo') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.bizNo ?? ''"
        :aria-label="t('page.log.operation.bizNo')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.log.operation.bizNo') })"
        @update:model-value="value => props.ctx.updateSearchDraft({ bizNo: String(value) })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.log.operation.content') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.content ?? ''"
        :aria-label="t('page.log.operation.content')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.log.operation.content') })"
        @update:model-value="value => props.ctx.updateSearchDraft({ content: String(value) })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.log.traceId') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.traceId ?? ''"
        :aria-label="t('page.log.traceId')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.log.traceId') })"
        @update:model-value="value => props.ctx.updateSearchDraft({ traceId: String(value) })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.log.apiLogId') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.apiLogId ?? ''"
        :aria-label="t('page.log.apiLogId')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.log.apiLogId') })"
        @update:model-value="value => props.ctx.updateSearchDraft({ apiLogId: value ? String(value) : undefined })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup class="xl:col-span-3">
      <InputGroupLabel>{{ t('page.log.timeRange') }}</InputGroupLabel>
      <FormDateRangePicker
        :model-value="props.ctx.timeRange.value"
        value-kind="DATETIME"
        variant="group"
        :preset-keys="[...LOG_RANGE_PRESET_KEYS]"
        :aria-label="t('page.log.timeRange')"
        :placeholder="t('fields.selectPlaceholder', { label: t('page.log.timeRange') })"
        @update:model-value="props.ctx.setTimeRange"
      />
    </InputGroup>
  </DataTableFilter>
</template>

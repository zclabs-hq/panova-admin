<script setup lang="ts">
import type { UseLogOperationPageReturn } from '../composables/useLogOperationPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { LOG_RANGE_PRESET_KEYS } from '@panova/framework/constants'
import { InputGroup, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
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
    <InputGroup :label="t('page.log.operation.bizNo')">
      <InputGroupTextInput
        :model-value="searchParams.bizNo ?? ''"
        @update:model-value="value => props.ctx.updateSearchDraft({ bizNo: String(value) })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup :label="t('page.log.operation.content')">
      <InputGroupTextInput
        :model-value="searchParams.content ?? ''"
        @update:model-value="value => props.ctx.updateSearchDraft({ content: String(value) })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup :label="t('page.log.traceId')">
      <InputGroupTextInput
        :model-value="searchParams.traceId ?? ''"
        @update:model-value="value => props.ctx.updateSearchDraft({ traceId: String(value) })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup :label="t('page.log.apiLogId')">
      <InputGroupTextInput
        :model-value="searchParams.apiLogId ?? ''"
        @update:model-value="value => props.ctx.updateSearchDraft({ apiLogId: value ? String(value) : undefined })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup :label="t('page.log.timeRange')" class="xl:col-span-3">
      <FormDateRangePicker
        :model-value="props.ctx.timeRange.value"
        value-kind="DATETIME"
        variant="group"
        :preset-keys="[...LOG_RANGE_PRESET_KEYS]"
        @update:model-value="props.ctx.setTimeRange"
      />
    </InputGroup>
  </DataTableFilter>
</template>

<script setup lang="ts">
import type { UseLogDataChangePageReturn } from '../composables/useLogDataChangePage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { LOG_RANGE_PRESET_KEYS } from '@panova/framework/constants'
import { InputGroupLabel, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { useI18n } from 'vue-i18n'

// 数据变更的基础筛选：数据表、记录 ID、追踪标识和时间范围
defineOptions({ name: 'LogDataChangeSearch' })

const props = defineProps<{
  /** 数据变更分页和筛选状态 */
  ctx: UseLogDataChangePageReturn
}>()

const { t } = useI18n()

/** 输入期间编辑、尚未提交的查询条件 */
const { searchParams } = props.ctx
</script>

<template>
  <DataTableFilter @search="props.ctx.handleSearch" @reset="props.ctx.handleReset">
    <InputGroup>
      <InputGroupLabel>{{ t('page.log.dataChange.tableName') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.tableName ?? ''"
        :aria-label="t('page.log.dataChange.tableName')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.log.dataChange.tableName') })"
        @update:model-value="value => props.ctx.updateSearchDraft({ tableName: String(value) })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.log.dataChange.rowId') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.rowId ?? ''"
        :aria-label="t('page.log.dataChange.rowId')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.log.dataChange.rowId') })"
        @update:model-value="value => props.ctx.updateSearchDraft({ rowId: String(value) })"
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

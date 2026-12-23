<script setup lang="ts">
import type { UseLogApiPageReturn } from '../composables/useLogApiPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { LOG_RANGE_PRESET_KEYS } from '@panova/framework/constants'
import { DICT_TYPE, LOG_RESULT } from '@panova/framework/enums'
import { InputGroupLabel, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { isEnumValue } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'

// 接口日志的基础筛选：接口名称、结果、追踪标识和时间范围
defineOptions({ name: 'LogApiSearch' })

const props = defineProps<{
  /** 接口日志分页和筛选状态 */
  ctx: UseLogApiPageReturn
}>()

const { t } = useI18n()

/** 日志结果字典 */
const resultDict = useDict(DICT_TYPE.LOG_RESULT)

/** 输入期间编辑、尚未提交的查询条件 */
const { searchParams } = props.ctx

/**
 * 结果下拉的取值收窄为接口日志的执行结果，清空时不限制
 * @param value 下拉返回的原始值
 */
function handleResultChange(value: Nullable<string | number | boolean | ''>) {
  const result = String(value ?? '')

  props.ctx.updateSearchDraft({
    result: isEnumValue(LOG_RESULT, result)
      ? result
      : '',
  })
}
</script>

<template>
  <DataTableFilter @search="props.ctx.handleSearch" @reset="props.ctx.handleReset">
    <InputGroup>
      <InputGroupLabel>{{ t('page.log.actionName') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.actionName ?? ''"
        :aria-label="t('page.log.actionName')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.log.actionName') })"
        @update:model-value="value => props.ctx.updateSearchDraft({ actionName: String(value) })"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.log.result.title') }}</InputGroupLabel>
      <InputGroupSelect
        :model-value="searchParams.result"
        :options="resultDict.options.value"
        :aria-label="t('page.log.result.title')"
        :placeholder="t('fields.selectPlaceholder', { label: t('page.log.result.title') })"
        @update:model-value="handleResultChange"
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

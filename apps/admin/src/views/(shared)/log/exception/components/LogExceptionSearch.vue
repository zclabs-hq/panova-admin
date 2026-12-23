<script setup lang="ts">
import type { UseLogExceptionPageReturn } from '../composables/useLogExceptionPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { LOG_RANGE_PRESET_KEYS } from '@panova/framework/constants'
import { DICT_TYPE, LOG_EXCEPTION_TYPE } from '@panova/framework/enums'
import { InputGroupLabel, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { isEnumValue } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'

// 异常日志的基础筛选，分组和逐条两种视图共用；指纹也固定显示，查看全部记录或关联跳转时自动填入
defineOptions({ name: 'LogExceptionSearch' })

const props = defineProps<{
  /** 异常日志分页和筛选状态 */
  ctx: UseLogExceptionPageReturn
}>()

const { t } = useI18n()

/** 异常类型字典 */
const exceptionTypeDict = useDict(DICT_TYPE.LOG_EXCEPTION_TYPE)

/** 输入期间编辑、尚未提交的查询条件 */
const { searchParams } = props.ctx

/**
 * 异常类型下拉的取值收窄为已知类型，清空时不限制
 * @param value 下拉返回的原始值
 */
function handleExceptionTypeChange(value: Nullable<string | number | boolean | ''>) {
  const exceptionType = String(value ?? '')

  props.ctx.updateSearchDraft({
    exceptionType: isEnumValue(LOG_EXCEPTION_TYPE, exceptionType)
      ? exceptionType
      : '',
  })
}
</script>

<template>
  <DataTableFilter @search="props.ctx.handleSearch" @reset="props.ctx.handleReset">
    <InputGroup>
      <InputGroupLabel>{{ t('page.log.exceptionType.title') }}</InputGroupLabel>
      <InputGroupSelect
        :model-value="searchParams.exceptionType"
        :options="exceptionTypeDict.options.value"
        :aria-label="t('page.log.exceptionType.title')"
        :placeholder="t('fields.selectPlaceholder', { label: t('page.log.exceptionType.title') })"
        @update:model-value="handleExceptionTypeChange"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.log.exception.exceptionClass') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.exceptionClass ?? ''"
        :aria-label="t('page.log.exception.exceptionClass')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.log.exception.exceptionClass') })"
        @update:model-value="value => props.ctx.updateSearchDraft({ exceptionClass: String(value) })"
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
      <InputGroupLabel>{{ t('page.log.exception.fingerprint') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.fingerprint ?? ''"
        :aria-label="t('page.log.exception.fingerprint')"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.log.exception.fingerprint') })"
        @update:model-value="value => props.ctx.updateSearchDraft({ fingerprint: String(value) })"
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

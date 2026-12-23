<script setup lang="ts">
import type { UseMessageChannelPageReturn } from '../composables/useMessageChannelPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { MESSAGE_CHANNELS } from '@panova/framework/enums'
import { toStatusSearchValue } from '@panova/framework/lib/form'
import { InputGroupLabel, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { isOneOf } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'

// 渠道账号搜索区
defineOptions({ name: 'MessageChannelSearch' })

const props = defineProps<Props>()

interface Props {
  /** 渠道账号页面状态 */
  ctx: UseMessageChannelPageReturn
}

const { t } = useI18n()

/** 输入期间尚未应用的搜索条件 */
const { searchParams } = props.ctx.page.table

/**
 * 更新名称或标识关键词
 *
 * @param value 输入框的新值
 */
function handleKeywordChange(value: string) {
  searchParams.value = { ...searchParams.value, keyword: value }
}

/**
 * 更新渠道类型筛选
 *
 * @param value 渠道类型选择器的新值
 */
function handleChannelTypeChange(value: Nullable<string | number | boolean | ''>) {
  searchParams.value = {
    ...searchParams.value,
    channelType: isOneOf(MESSAGE_CHANNELS, value)
      ? value
      : '',
  }
}

/**
 * 更新驱动筛选
 *
 * @param value 驱动选择器的新值
 */
function handleProviderChange(value: Nullable<string | number | boolean | ''>) {
  searchParams.value = {
    ...searchParams.value,
    provider: String(value ?? ''),
  }
}

/**
 * 更新状态筛选
 *
 * @param value 状态选择器的新值
 */
function handleStatusChange(value: Nullable<string | number | boolean | ''>) {
  searchParams.value = {
    ...searchParams.value,
    status: toStatusSearchValue(value),
  }
}

/** 提交搜索条件并刷新表格 */
async function handleSearch() {
  await props.ctx.page.table.updateSearchParams({ ...searchParams.value })
}

/** 清空搜索条件 */
async function handleReset() {
  await props.ctx.page.table.reset()
}
</script>

<template>
  <DataTableFilter @search="handleSearch" @reset="handleReset">
    <InputGroup class="xl:col-span-3">
      <InputGroupLabel>{{ t('file.keyword') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.keyword ?? ''"
        :placeholder="t('page.system.messageChannel.searchPlaceholder')"
        @update:model-value="(v) => handleKeywordChange(String(v ?? ''))"
        @enter="handleSearch"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.system.messageChannel.channelType') }}</InputGroupLabel>
      <InputGroupSelect
        :aria-label="t('page.system.messageChannel.channelType')"
        :model-value="searchParams.channelType"
        :options="props.ctx.channelTypeOptions.value"
        :placeholder="t('fields.selectPlaceholder', { label: t('page.system.messageChannel.channelType') })"
        @update:model-value="handleChannelTypeChange"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('page.system.messageChannel.provider') }}</InputGroupLabel>
      <InputGroupSelect
        :aria-label="t('page.system.messageChannel.provider')"
        :model-value="searchParams.provider"
        :options="props.ctx.providerOptions.value"
        :placeholder="t('fields.selectPlaceholder', { label: t('page.system.messageChannel.provider') })"
        @update:model-value="handleProviderChange"
      />
    </InputGroup>
    <InputGroup>
      <InputGroupLabel>{{ t('common.status') }}</InputGroupLabel>
      <InputGroupSelect
        :aria-label="t('common.status')"
        :model-value="searchParams.status"
        :options="props.ctx.statusDict.options.value"
        :placeholder="t('fields.selectPlaceholder', { label: t('common.status') })"
        @update:model-value="handleStatusChange"
      />
    </InputGroup>
  </DataTableFilter>
</template>

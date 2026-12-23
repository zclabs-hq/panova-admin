<script setup lang="ts">
import type { UseGroupPageReturn } from '../composables/useGroupPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { InputGroupLabel, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { useI18n } from 'vue-i18n'

// 执行器筛选区沿用 DataTable 的查询与重置布局
defineOptions({ name: 'GroupSearch' })

const props = defineProps<{
  /** 当前执行器页面状态 */
  ctx: UseGroupPageReturn
}>()

const { t } = useI18n()

/** 输入期间修改的筛选草稿 */
const { searchParams } = props.ctx.table

/**
 * 更新 AppName 筛选
 * @param value 输入框的新值
 */
function handleAppnameChange(value: string) {
  searchParams.value = { ...searchParams.value, appname: value }
}

/**
 * 更新执行器名称筛选
 * @param value 输入框的新值
 */
function handleTitleChange(value: string) {
  searchParams.value = { ...searchParams.value, name: value }
}
</script>

<template>
  <DataTableFilter @search="props.ctx.handleSearch" @reset="props.ctx.handleReset">
    <InputGroup class="xl:col-span-3">
      <InputGroupLabel>AppName</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.appname ?? ''"
        :placeholder="t('fields.inputPlaceholder', { label: 'AppName' })"
        @update:model-value="v => handleAppnameChange(String(v ?? ''))"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup class="xl:col-span-3">
      <InputGroupLabel>{{ t('page.job.executor') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="searchParams.name ?? ''"
        :placeholder="t('fields.inputPlaceholder', { label: t('page.job.executor') })"
        @update:model-value="v => handleTitleChange(String(v ?? ''))"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
  </DataTableFilter>
</template>

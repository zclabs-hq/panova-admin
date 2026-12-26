<script setup lang="ts">
import type { UseGroupPageReturn } from '../composables/useGroupPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { InputGroup, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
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
    <InputGroup label="AppName">
      <InputGroupTextInput
        :model-value="searchParams.appname ?? ''"
        @update:model-value="v => handleAppnameChange(String(v ?? ''))"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
    <InputGroup :label="t('page.job.executor')">
      <InputGroupTextInput
        :model-value="searchParams.name ?? ''"
        @update:model-value="v => handleTitleChange(String(v ?? ''))"
        @enter="props.ctx.handleSearch"
      />
    </InputGroup>
  </DataTableFilter>
</template>

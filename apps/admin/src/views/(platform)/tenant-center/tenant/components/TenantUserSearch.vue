<script setup lang="ts">
import type { UseTenantUserTabReturn } from '../composables/useTenantUserTab'
import type { TenantUserSearchField } from '../table/tenant-user-field-search'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { toStatusSearchValue } from '@panova/framework/lib/form'
import { InputGroupDivider, InputGroupLabel, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { toTenantUserFieldQuery } from '../table/tenant-user-field-search'

// 租户成员搜索栏：按账号、昵称等字段加状态筛选成员表格
defineOptions({ name: 'TenantUserSearch' })

const props = defineProps<Props>()

interface Props {
  /** 租户成员页的搜索条件、字典与查询操作 */
  ctx: UseTenantUserTabReturn
}

const { t } = useI18n()

/** 输入期间尚未应用的成员搜索条件 */
const { searchParams } = props.ctx.table

/** 字段选择和值输入的页面状态 */
const { searchField, searchValue } = props.ctx

/** 搜索字段对应的显示名称 */
const fieldLabelMap = {
  account: 'fields.account',
  nickname: 'fields.nickname',
  realName: 'fields.realName',
  phone: 'fields.phone',
} satisfies Record<TenantUserSearchField, string>

/** 根据当前语言生成租户成员可搜索字段的下拉选项 */
const fieldOptions = computed((): { value: TenantUserSearchField, label: string }[] => [
  {
    value: 'account',
    label: t('fields.account'),
  },
  {
    value: 'nickname',
    label: t('fields.nickname'),
  },
  {
    value: 'realName',
    label: t('fields.realName'),
  },
  {
    value: 'phone',
    label: t('fields.phone'),
  },
])

/** 根据当前搜索字段生成关键词输入框提示 */
const placeholder = computed(() =>
  t('fields.inputPlaceholder', {
    label: t(fieldLabelMap[searchField.value]),
  }),
)

/**
 * 更新租户成员的启用状态筛选条件
 *
 * @param value 状态选择器返回的原始值
 */
function handleStatusChange(value: Nullable<string | number | boolean | ''>) {
  searchParams.value = {
    ...searchParams.value,
    status: toStatusSearchValue(value),
  }
}

/**
 * 按选中的字段和关键词提交租户成员搜索条件
 *
 * @returns 搜索请求完成后的异步结果
 */
async function handleSearch() {
  await props.ctx.table.updateSearchParams({
    ...searchParams.value,
    ...toTenantUserFieldQuery(searchField.value, searchValue.value),
  })
}

/**
 * 清空字段搜索条件并恢复租户成员表格初始状态
 *
 * @returns 重置请求完成后的异步结果
 */
async function handleReset() {
  await props.ctx.resetSearch()
}
</script>

<template>
  <DataTableFilter
    @search="handleSearch"
    @reset="handleReset"
  >
    <!-- 字段搜索：左侧选择字段，右侧输入关键词 -->
    <InputGroup class="xl:col-span-4">
      <InputGroupSelect
        v-model="searchField"
        variant="field"
        :aria-label="t('advancedFilter.selectField')"
        :options="fieldOptions"
        :clearable="false"
      />
      <InputGroupDivider />
      <InputGroupTextInput
        v-model="searchValue"
        input-class="pl-tight"
        :placeholder="placeholder"
        @enter="handleSearch"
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

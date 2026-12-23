<script setup lang="ts">
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { UseSalesOrderPageReturn } from '../composables/useSalesOrderPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { InputGroupLabel, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { toInputString } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'

interface Props {
  /** 订单筛选草稿与服务器查询入口 */
  table: UseSalesOrderPageReturn['page']['table']
  /** 单据类型的字典选项和展示文案 */
  billTypeDict: UseDictReturn
  /** 单据类型字段被字段权限隐藏时同步收起筛选条件 */
  hideBillType?: boolean
}

// 销售订单的单据号与类型搜索区
defineOptions({ name: 'SalesOrderSearch' })

const props = withDefaults(defineProps<Props>(), {
  hideBillType: false,
})

const { t } = useI18n()

/** 输入期间尚未应用的订单搜索条件 */
const { searchParams } = props.table

/**
 * 更新单据号
 * @param value 单据号输入框的新文本
 */
function handleBillNoChange(value: string) {
  searchParams.value = { ...searchParams.value, billNo: value }
}

/**
 * 更新单据类型
 * @param value 单据类型选择器的新值
 */
function handleBillTypeChange(value: Nullable<string | number | boolean | ''>) {
  searchParams.value = {
    ...searchParams.value,
    billType: toInputString(value),
  }
}

/** 提交搜索 */
async function handleSearch() {
  await props.table.updateSearchParams({ ...searchParams.value })
}

/** 清空搜索 */
async function handleReset() {
  await props.table.reset()
}
</script>

<template>
  <DataTableFilter
    @search="handleSearch"
    @reset="handleReset"
  >
    <InputGroup class="xl:col-span-3">
      <InputGroupLabel>{{ t('fields.billNo') }}</InputGroupLabel>
      <InputGroupTextInput
        :model-value="toInputString(searchParams.billNo)"
        :placeholder="t('fields.inputPlaceholder', { label: t('fields.billNo') })"
        @update:model-value="(value) => handleBillNoChange(toInputString(value))"
        @enter="handleSearch"
      />
    </InputGroup>
    <InputGroup v-if="!props.hideBillType">
      <InputGroupLabel>{{ t('fields.billType') }}</InputGroupLabel>
      <InputGroupSelect
        :aria-label="t('fields.billType')"
        :model-value="searchParams.billType"
        :options="props.billTypeDict.options.value"
        :placeholder="t('fields.selectPlaceholder', { label: t('fields.billType') })"
        @update:model-value="handleBillTypeChange"
      />
    </InputGroup>
  </DataTableFilter>
</template>

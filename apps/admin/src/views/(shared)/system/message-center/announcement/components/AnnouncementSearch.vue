<script setup lang="ts">
import type { AnnouncementSearchParams } from '@panova/framework/service/api'
import type { UseAnnouncementPageReturn } from '../composables/useAnnouncementPage'
import { DataTableFilter } from '@panova/framework/components/data-table'
import { useDict } from '@panova/framework/composables/useDict'
import { ANNOUNCEMENT_STATUS, DICT_TYPE } from '@panova/framework/enums'
import { InputGroup, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { isEnumValue } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'

// 公告筛选区：标题、编号、栏目和状态
defineOptions({ name: 'AnnouncementSearch' })

const props = defineProps<Props>()

interface Props {
  /** 公告管理页状态 */
  ctx: UseAnnouncementPageReturn
}

const { t } = useI18n()

/** 栏目选项 */
const sections = useDict(DICT_TYPE.ANNOUNCEMENT_SECTION)

/** 输入期间编辑但尚未应用的查询条件 */
const { searchParams } = props.ctx.table

/**
 * 选择器的值收窄为公告状态
 *
 * @param value 选择器返回的原始值
 * @returns 已知状态，其他值视为全部
 */
function toStatus(value: Nullable<string | number | boolean | ''>): AnnouncementSearchParams['status'] {
  return isEnumValue(ANNOUNCEMENT_STATUS, value)
    ? value
    : ''
}

/**
 * 修改一项文本筛选条件，去掉首尾空格
 *
 * @param key 筛选字段
 * @param value 输入的文本
 */
function handleTextChange(key: 'title' | 'announcementNo', value: string) {
  searchParams.value = {
    ...searchParams.value,
    [key]: value.trim(),
  }
}

/**
 * 修改栏目筛选
 *
 * @param value 选择器的新值
 */
function handleSectionChange(value: Nullable<string | number | boolean | ''>) {
  searchParams.value = {
    ...searchParams.value,
    sectionCode: value == null
      ? ''
      : String(value),
  }
}

/**
 * 修改状态筛选
 *
 * @param value 选择器的新值
 */
function handleStatusChange(value: Nullable<string | number | boolean | ''>) {
  searchParams.value = {
    ...searchParams.value,
    status: toStatus(value),
  }
}

/** 提交筛选条件并刷新表格 */
async function handleSearch() {
  await props.ctx.table.updateSearchParams({ ...searchParams.value })
}

/** 清空筛选条件 */
async function handleReset() {
  await props.ctx.table.reset()
}
</script>

<template>
  <DataTableFilter @search="handleSearch" @reset="handleReset">
    <InputGroup :label="t('page.system.announcement.column.title')">
      <InputGroupTextInput
        :model-value="searchParams.title ?? ''"
        @update:model-value="(v) => handleTextChange('title', String(v ?? ''))"
        @enter="handleSearch"
      />
    </InputGroup>
    <InputGroup :label="t('page.system.announcement.column.no')">
      <InputGroupTextInput
        :model-value="searchParams.announcementNo ?? ''"
        @update:model-value="(v) => handleTextChange('announcementNo', String(v ?? ''))"
        @enter="handleSearch"
      />
    </InputGroup>
    <InputGroup :label="t('page.system.announcement.column.section')">
      <InputGroupSelect
        :model-value="searchParams.sectionCode"
        :options="sections.options.value"
        @update:model-value="handleSectionChange"
      />
    </InputGroup>
    <InputGroup :label="t('common.status')">
      <InputGroupSelect
        :model-value="searchParams.status"
        :options="props.ctx.statusOptions.value"
        @update:model-value="handleStatusChange"
      />
    </InputGroup>
  </DataTableFilter>
</template>

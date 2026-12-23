<script setup lang="ts">
import type { OperationTimeline } from '../composables/useOperationTimeline'
import type { OperationLogFilter } from '../shared/timeline'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { LOG_RANGE_PRESET_KEYS } from '@panova/framework/constants'
import { InputGroupLabel } from '@panova/ui/components/ui-ext/input-group'
import { ResponsiveTabs } from '@panova/ui/components/ui-ext/responsive-tabs'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { Separator } from '@panova/ui/components/ui/separator'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { OPERATION_LOG_FILTERS } from '../shared/timeline'

// 操作记录的类型筛选，完整日志页另带时间范围；抽屉固定查默认时间范围
defineOptions({ name: 'OperationLogFilters' })

const props = withDefaults(defineProps<{
  /** 抽屉或完整日志页的时间线 */
  timeline: OperationTimeline
  /** 是否显示时间范围 */
  range?: boolean
}>(), {
  range: false,
})

const { t } = useI18n()

/** 类型筛选在桌面与移动端共用同一组选项 */
const filterOptions = computed(() => OPERATION_LOG_FILTERS.map(value => ({
  value,
  label: t(`page.operationLog.filter.${value}`),
})))

/**
 * 切换类型筛选
 *
 * @param value 选中的筛选
 */
function handleFilter(value: OperationLogFilter) {
  props.timeline.setFilter(value)
}
</script>

<template>
  <div class="row flex-wrap gap-tight">
    <ResponsiveTabs
      :model-value="props.timeline.filter.value"
      :options="filterOptions"
      :label="t('page.operationLog.filterLabel')"
      dropdown-class="w-24"
      @update:model-value="handleFilter"
    />
    <template v-if="props.range">
      <Separator orientation="vertical" class="h-5!" />
      <InputGroup class="w-auto">
        <InputGroupLabel>{{ t('page.log.timeRange') }}</InputGroupLabel>
        <FormDateRangePicker
          variant="group"
          value-kind="DATETIME"
          :aria-label="t('page.log.timeRange')"
          :placeholder="t('fields.selectPlaceholder', { label: t('page.log.timeRange') })"
          :model-value="props.timeline.localRange.value"
          :clearable="false"
          :preset-keys="[...LOG_RANGE_PRESET_KEYS]"
          @update:model-value="props.timeline.setLocalRange"
        />
      </InputGroup>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { OverviewDailyRow } from '../composables/useOverviewDailyTable'
import { DataTableRoot, DataTableTable } from '@panova/framework/components/data-table'
import { useI18n } from 'vue-i18n'
import { useOverviewDailyTable } from '../composables/useOverviewDailyTable'

// 查询范围内每一天的执行明细，填满所在网格并在表格内部滚动
defineOptions({ name: 'OverviewDailyBreakdown' })

/** 明细与趋势图共用同一批查询结果 */
const props = defineProps<{
  /** 按日期合并后的执行次数 */
  daily: OverviewDailyRow[]
}>()

const { t } = useI18n()

/** 日期变动时刷新本地表格的行数 */
const table = useOverviewDailyTable(() => props.daily)
</script>

<template>
  <section class="display-card min-h-0 gap-base">
    <h2 class="text-title">
      {{ t('page.job.dailyBreakdown') }}
    </h2>
    <DataTableRoot surface="card" class="min-h-0 flex-1">
      <DataTableTable :table="table.table" size="sm" :show-footer="false" />
    </DataTableRoot>
  </section>
</template>

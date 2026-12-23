import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { MaybeRefOrGetter } from 'vue'
import { useDataTable } from '@panova/framework/components/data-table'
import { computed, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_TABLE_KEY } from '#/constants/table-key'

/** 趋势图中的一日执行数量 */
export interface OverviewDailyRow {
  /** 上海日期 */
  date: string
  /** 运行中的执行次数 */
  running: number
  /** 成功的执行次数 */
  success: number
  /** 失败的执行次数 */
  failure: number
}

/**
 * 每日执行明细使用本地表格；数据随趋势查询更新
 * @param daily 趋势图已合并的每日记录
 */
export function useOverviewDailyTable(daily: MaybeRefOrGetter<OverviewDailyRow[]>) {
  const { t } = useI18n()

  /** 日期与三种执行数量 */
  const columns = computed<DataTableColumn<OverviewDailyRow>[]>(() => [
    {
      accessorKey: 'date',
      header: t('page.job.date'),
      size: 160,
    },
    {
      accessorKey: 'running',
      header: t('page.job.running'),
      size: 120,
    },
    {
      accessorKey: 'success',
      header: t('page.job.success'),
      size: 120,
    },
    {
      accessorKey: 'failure',
      header: t('page.job.failed'),
      size: 120,
    },
  ])

  /** 图表返回全部日期，由限高容器承担滚动 */
  const table = useDataTable<OverviewDailyRow>({
    tableKey: JOB_TABLE_KEY.PLATFORM_JOB_OVERVIEW_DAILY,
    data: computed(() => toValue(daily)),
    columns,
    rowId: row => row.date,
    showIndex: false,
    enableColumnResizing: false,
    enableSorting: false,
    enableColumnFilters: false,
  })

  return table
}

import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { LogDataChangeField } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import { useDataTable } from '@panova/framework/components/data-table'
import { computed, ref, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatLogScalar } from '../shared'

/** 字段对比表展示的一行，保存字段名称和前后内容 */
export interface LogChangeRow {
  /** 变更字段的物理列名 */
  field: string
  /** 字段的展示名称 */
  label: string
  /** 格式化后的变更前内容 */
  before: string
  /** 格式化后的变更后内容 */
  after: string
}

/**
 * 将一条日志的字段变更整理为可搜索、分页和逐项展开的对比表
 * @param changes 一条记录中的字段变更列表
 */
export function useLogChangeCompare(changes: MaybeRefOrGetter<LogDataChangeField[]>) {
  const { t } = useI18n()

  /** 字段对比表当前使用的搜索文本 */
  const search = ref('')

  /** 先处理脱敏和整行快照缺失，再格式化字段值，避免把无旧行误显示成空值 */
  const rows = computed<LogChangeRow[]>(() => toValue(changes).map(field => ({
    field: field.field,
    label: field.label || field.field,
    before: field.masked === true
      ? t('page.log.value.masked')
      : field.beforePresent === false
        ? t('page.log.value.absentOld')
        : formatLogScalar(field.before, t),
    after: field.masked === true
      ? t('page.log.value.masked')
      : field.afterPresent === false
        ? t('page.log.value.absentNew')
        : formatLogScalar(field.after, t),
  })))

  /** 按字段名或说明匹配关键词后的变更列表 */
  const filteredRows = computed(() => {
    const keyword = search.value.trim().toLowerCase()

    return rows.value.filter(row => !keyword || `${row.field} ${row.label}`.toLowerCase().includes(keyword))
  })

  /** 字段名、变更前和变更后的三列配置 */
  const columns = computed<DataTableColumn<LogChangeRow>[]>(() => [
    {
      accessorKey: 'field',
      header: t('page.log.changeField'),
      size: 180,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      accessorKey: 'before',
      header: t('page.log.before'),
      size: 240,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      accessorKey: 'after',
      header: t('page.log.after'),
      size: 240,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
  ])

  /** 字段对比使用的本地分页表格 */
  const table = useDataTable<LogChangeRow>({
    tableKey: 'log.field-compare',
    data: filteredRows,
    columns,
    /**
     * 使用物理字段名标识对比行
     * @param row 准备展示前后值对比的变更记录
     */
    rowId: row => row.field,
    showIndex: false,
    // 变更字段已随日志完整返回，使用本地分页，避免几十个字段同时撑开抽屉
    initialPagination: { pageIndex: 0, pageSize: 10 },
    paginationMode: 'client',
    enableColumnResizing: false,
    enableSorting: false,
    enableColumnFilters: false,
    persistLayout: false,
    /** 允许展开每个变更字段，查看未截断的前后内容 */
    getRowCanExpand: () => true,
  })

  /**
   * 更换字段关键词后回到第一页并收起全文，避免停留在没有匹配项的后续页
   * @param value 需要规范化为对比文本的字段原值
   */
  function handleSearch(value: string | number) {
    search.value = String(value)
    table.resetPagination()
    table.clearExpanded()
  }
  return {
    search,
    table,
    filteredRows,
    handleSearch,
  }
}

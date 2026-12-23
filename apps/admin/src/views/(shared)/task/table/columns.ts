import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { SystemTaskResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatTaskDuration } from '@panova/framework/stores/background-task'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'

/**
 * 定义「我的任务」表格列，任务名称、状态、结果和提交时间由各自的插槽渲染
 *
 * @param t 国际化函数
 * @param dicts 状态与业务来源字典
 * @param dicts.status 任务状态字典
 * @param dicts.business 业务来源字典
 * @returns 列定义数组
 */
export function createMyTaskColumns(
  t: I18nFn,
  dicts: { status: UseDictReturn, business: UseDictReturn },
): DataTableColumn<SystemTaskResult>[] {
  return [
    {
      id: 'task',
      header: t('task.list.columns.task'),
      accessorKey: 'title',
      size: 260,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    {
      id: 'business',
      header: t('task.list.columns.business'),
      accessorKey: 'businessType',
      size: 130,
      cell: ({ row }) => {
        const { businessModule, businessType } = row.original

        if (!businessModule || !businessType) {
          return EMPTY_VALUE_PLACEHOLDER
        }

        const code = `${businessModule}:${businessType}`

        return dicts.business.label(code, code)
      },
    },
    {
      id: 'status',
      header: t('common.status'),
      accessorKey: 'status',
      size: 110,
    },
    {
      id: 'result',
      header: t('task.list.columns.result'),
      accessorKey: 'succeeded',
      size: 180,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    {
      id: 'duration',
      header: t('task.list.columns.duration'),
      accessorKey: 'finishedAt',
      size: 95,
      cell: ({ row }) => formatTaskDuration(row.original.startedAt, row.original.finishedAt, t),
    },
    {
      id: 'createdAt',
      header: t('task.list.columns.createdAt'),
      accessorKey: 'createdAt',
      size: 150,
    },
    actionsColumn(t, { size: 120 }),
  ]
}

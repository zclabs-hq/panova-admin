import type { DataTableCellContext, DataTableColumn, DataTableRowInstance } from '@panova/framework/components/data-table'

import type { I18nFn } from '@panova/framework/locales'
import type { SandboxUser } from './shared'
import { actionsColumn } from '@panova/framework/components/data-table'

import { roleOptions, statusOptions, teamOptions } from './shared'

/**
 * 自定义的评分区间筛选：range 筛选器传入 [最小值, 最大值] 数组，任一端可能未填写，
 * 缺哪端就不限制哪端；值不是数组时视为未筛选，全部放行
 *
 * @param row 要检查的演示数据
 * @param columnId 要筛选的表格列 ID
 * @param value 当前输入或选择的值
 * @returns 当前行的评分在指定范围内时返回 true
 */
function scoreRangeFilter(row: DataTableRowInstance<SandboxUser>, columnId: string, value: unknown) {
  if (!Array.isArray(value)) {
    return true
  }

  const score = row.getValue<number>(columnId)

  const min = typeof value[0] === 'number'
    ? value[0]
    : undefined

  const max = typeof value[1] === 'number'
    ? value[1]
    : undefined

  return (min == null || score >= min) && (max == null || score <= max)
}

/**
 * 评分列的默认渲染；演示页用 cell-score 插槽覆盖成行内编辑，未传插槽时直接显示分数
 *
 * @param context 当前评分单元格
 * @returns 当前行的评分
 */
function renderScore(context: DataTableCellContext<SandboxUser>) {
  return context.row.original.score
}

/**
 * 实验台的业务列定义：每一列刻意演示一种不同的列能力
 *
 * @param t 当前语言的翻译函数
 * @returns 实验台使用的表格列
 */
export function createPlaygroundColumns(t: I18nFn): DataTableColumn<SandboxUser>[] {
  return [
    {
      accessorKey: 'name',
      header: '用户',
      enableColumnFilter: true,
      size: 220,
      meta: {
        label: '用户',
        align: 'left',
        headerAlign: 'center',
        filterVariant: 'text',
        filterPlaceholder: '按姓名过滤',
      },
    },
    {
      accessorKey: 'email',
      header: '邮箱',
      enableColumnFilter: true,
      size: 220,
      meta: {
        label: '邮箱',
        align: 'left',
        headerAlign: 'center',
        filterVariant: 'text',
        filterPlaceholder: '按邮箱过滤',
      },
    },
    {
      accessorKey: 'team',
      header: '团队',
      enableColumnFilter: true,
      size: 160,
      meta: {
        label: '团队',
        align: 'left',
        headerAlign: 'center',
        filterVariant: 'select',
        filterOptions: teamOptions,
      },
    },
    // 角色、状态两列开了 enableGrouping，是分组下拉里仅有的两个分组维度；
    // 下拉筛选传的是单个选项值，用 equalsString 精确匹配，避免默认的包含匹配误命中
    {
      accessorKey: 'role',
      header: '角色',
      enableGrouping: true,
      enableColumnFilter: true,
      filterFn: 'equalsString',
      size: 110,
      meta: {
        label: '角色',
        filterVariant: 'select',
        filterOptions: roleOptions,
      },
    },
    {
      accessorKey: 'status',
      header: '状态',
      enableGrouping: true,
      enableColumnFilter: true,
      filterFn: 'equalsString',
      size: 110,
      meta: {
        label: '状态',
        filterVariant: 'select',
        filterOptions: statusOptions,
      },
    },
    // 评分列同时演示区间筛选（自定义 filterFn）、行内编辑（页面插槽）和页脚平均值
    {
      accessorKey: 'score',
      header: '评分',
      enableColumnFilter: true,
      filterFn: scoreRangeFilter,
      cell: renderScore,
      size: 110,
      meta: {
        label: '评分',
        align: 'right',
        footer: true,
        aggregationFn: 'mean',
        filterVariant: 'range',
      },
    },
    // 页脚求和演示，与评分列的平均值形成对照
    {
      accessorKey: 'loginCount',
      header: '登录次数',
      size: 120,
      meta: {
        label: '登录次数',
        align: 'right',
        footer: true,
        aggregationFn: 'sum',
      },
    },
    {
      accessorKey: 'taskCount',
      header: '待办数',
      size: 110,
      meta: {
        label: '待办数',
        align: 'right',
      },
    },
    {
      accessorKey: 'createdAt',
      header: '创建时间',
      enableColumnFilter: true,
      size: 180,
      meta: {
        label: '创建时间',
        align: 'left',
        headerAlign: 'center',
        filterVariant: 'date',
      },
    },
    // 操作列由 meta.kind 标记为系统列，核心层会把它固定到结束侧；
    // 布局持久化不会保存系统列的显隐状态；宽度按置顶图标、查看和更多三个按钮计算
    actionsColumn(t, { size: 170 }),
  ]
}

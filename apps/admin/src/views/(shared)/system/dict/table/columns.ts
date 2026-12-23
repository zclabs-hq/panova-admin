import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { SysDictEntryResult, SysDictResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { isEnabled } from '@panova/framework/enums'
import { parseDictExtra, readDictExtraText, renderDictBadge } from '@panova/framework/lib/dict'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { h } from 'vue'

/**
 * 创建字典目录列；名称和编码需要展开按钮、复制按钮，由页面插槽渲染
 * 字典项不在目录上平铺，展开行内再查看和维护
 *
 * @param t i18n 翻译函数，列头文案取自它
 * @param statusDict 启停状态字典
 * @returns 字典目录表格列配置
 */
export function createDictColumns(t: I18nFn, statusDict: UseDictReturn): DataTableColumn<SysDictResult>[] {
  return [
    {
      header: t('page.system.dict.dictTitle'),
      accessorKey: 'name',
      size: 260,
      enableHiding: false,
      meta: { align: 'left', headerAlign: 'center' },
    },
    {
      header: t('fields.code'),
      accessorKey: 'code',
      size: 200,
    },
    {
      header: t('fields.sort'),
      accessorKey: 'sort',
      size: 80,
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 80,
      cell: ({ row }) => renderDictBadge(statusDict, row.original.status),
    },
    actionsColumn(t, { size: 150 }),
  ]
}

/**
 * 创建字典项表格列，操作列由页面插槽渲染
 *
 * @param t i18n 翻译函数，列头文案取自它
 * @param statusDict 状态徽标使用的字典
 * @returns 字典项表格列配置
 */
export function createDictItemColumns(
  t: I18nFn,
  statusDict: UseDictReturn,
): DataTableColumn<SysDictEntryResult>[] {
  return [
    {
      header: t('fields.label'),
      accessorKey: 'label',
      size: 160,
      meta: {
        ellipsis: true,
      },
      cell: ({ row }) => h('span', { class: 'font-medium' }, row.original.label),
    },
    {
      header: t('fields.value'),
      accessorKey: 'value',
      size: 140,
      meta: {
        ellipsis: true,
      },
    },
    {
      id: 'color',
      header: t('fields.color'),
      accessorFn: row => readDictExtraText(parseDictExtra(row.extra), 'color') ?? '',
      size: 120,
      cell: ({ getValue }) => {
        const color = getValue<string>()

        return color
          ? h('span', { class: 'font-mono text-caption-muted' }, color)
          : h('span', { class: 'text-muted-foreground' }, EMPTY_VALUE_PLACEHOLDER)
      },
    },
    {
      header: t('fields.description'),
      accessorKey: 'description',
      size: 200,
      meta: {
        ellipsis: true,
      },
    },
    {
      header: t('fields.sort'),
      accessorKey: 'sort',
      size: 80,
    },
    {
      header: t('fields.builtin'),
      accessorKey: 'builtin',
      size: 80,
      cell: ({ row }) => h(
        'span',
        { class: 'text-muted-foreground' },
        isEnabled(row.original.builtin)
          ? t('common.yes')
          : t('common.no'),
      ),
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 100,
      cell: ({ row }) => renderDictBadge(statusDict, row.original.status),
    },
    actionsColumn(t, { size: 120 }),
  ]
}

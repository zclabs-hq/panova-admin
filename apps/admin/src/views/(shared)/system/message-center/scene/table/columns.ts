import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { MessageSceneResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { toDisplayText } from '@panova/utils/display'
import { h } from 'vue'

/**
 * 消息场景列表的列，状态和来源由页面插槽渲染
 *
 * @param t 翻译函数
 * @param dicts 分类和渠道字典
 * @param dicts.category 消息分类字典
 * @param dicts.channel 消息渠道字典
 * @returns 表格列
 */
export function createMessageSceneColumns(t: I18nFn, dicts: { category: UseDictReturn, channel: UseDictReturn }): DataTableColumn<MessageSceneResult>[] {
  return [
    {
      accessorKey: 'name',
      header: t('page.system.messageScene.column.name'),
      size: 220,
      enableSorting: false,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', { class: 'font-medium' }, row.original.name),
    },
    {
      accessorKey: 'sceneCode',
      header: t('page.system.messageScene.column.code'),
      size: 220,
      enableSorting: false,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', { class: 'font-mono text-description-muted' }, row.original.sceneCode),
    },
    {
      accessorKey: 'category',
      header: t('page.system.messageScene.column.category'),
      size: 120,
      enableSorting: false,
      cell: ({ row }) => dicts.category.label(row.original.category),
    },
    {
      accessorKey: 'channels',
      header: t('page.system.messageScene.column.channels'),
      size: 200,
      enableSorting: false,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => toDisplayText(row.original.channels.map(item => dicts.channel.label(item.channel)).join(t('common.listSeparator'))),
    },
    {
      accessorKey: 'customized',
      header: t('page.system.messageScene.column.source'),
      size: 120,
      enableSorting: false,
    },
    {
      accessorKey: 'status',
      header: t('common.status'),
      size: 120,
      enableSorting: false,
    },
    actionsColumn(t, { size: 120 }),
  ]
}

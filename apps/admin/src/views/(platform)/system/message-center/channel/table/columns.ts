import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { MessageChannelResult } from '@panova/framework/service/api'
import { actionsColumn, createdAtColumn } from '@panova/framework/components/data-table'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { isPresent } from '@panova/utils/value'
import { h } from 'vue'

/** 渠道账号列定义的配置 */
export interface CreateMessageChannelColumnsOptions {
  /** 驱动显示名称 */
  providerLabel: (provider: string) => string
  /** 渠道名称，取自消息渠道字典 */
  channelLabel: (channel: string) => string
  /** 启停状态字典 */
  statusDict: UseDictReturn
}

/**
 * 创建渠道账号表格列
 *
 * @param t i18n 翻译函数
 * @param options 驱动和渠道的显示名称
 * @returns 渠道账号表格列
 */
export function createMessageChannelColumns(
  t: I18nFn,
  options: CreateMessageChannelColumnsOptions,
): DataTableColumn<MessageChannelResult>[] {
  return [
    {
      header: t('fields.name'),
      accessorKey: 'name',
      size: 220,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
      cell: ({ row }) => h('span', { class: 'row-inline gap-tight' }, [
        h('span', { class: 'truncate font-medium' }, row.original.name),
        row.original.isDefault === 1
          ? h('span', {
              class: [BADGE_BASE_CLASS, TONE_CLASS.primary],
            }, t('page.system.messageChannel.default'))
          : null,
      ]),
    },
    {
      header: t('page.system.messageChannel.code'),
      accessorKey: 'code',
      size: 160,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    {
      header: t('page.system.messageChannel.channelType'),
      accessorKey: 'channelType',
      size: 100,
      cell: ({ row }) => options.channelLabel(row.original.channelType),
    },
    {
      header: t('page.system.messageChannel.provider'),
      accessorKey: 'provider',
      size: 180,
      cell: ({ row }) => h('span', { class: 'row-inline gap-tight' }, [
        h('span', options.providerLabel(row.original.provider)),
        row.original.providerAvailable
          ? null
          : h('span', {
              class: [BADGE_BASE_CLASS, TONE_CLASS.destructive],
            }, t('page.system.messageChannel.providerUnavailable')),
      ]),
    },
    {
      header: t('page.system.messageChannel.rateLimit'),
      accessorKey: 'rateLimit',
      size: 130,
      cell: ({ row }) => isPresent(row.original.rateLimit)
        ? String(row.original.rateLimit)
        : t('page.system.messageChannel.unlimited'),
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 100,
      cell: ({ row }) => renderDictBadge(options.statusDict, row.original.status),
    },
    {
      header: t('fields.remark'),
      accessorKey: 'remark',
      size: 200,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    createdAtColumn(t, { size: 180 }),
    actionsColumn(t, { size: 140 }),
  ]
}

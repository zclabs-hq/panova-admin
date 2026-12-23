import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { FileStorageConfigResult } from '@panova/framework/service/api'
import { actionsColumn, createdAtColumn } from '@panova/framework/components/data-table'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { h } from 'vue'

/** 存储配置列定义的配置 */
export interface CreateFileStorageColumnsOptions {
  /** 驱动显示名称 */
  providerLabel: (provider: string) => string
  /** 启停状态字典 */
  statusDict: UseDictReturn
}

/**
 * 创建存储配置表格列
 *
 * @param t i18n 翻译函数
 * @param options 驱动显示名称
 * @returns 存储配置表格列
 */
export function createFileStorageColumns(
  t: I18nFn,
  options: CreateFileStorageColumnsOptions,
): DataTableColumn<FileStorageConfigResult>[] {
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
            }, t('fileStorage.default'))
          : null,
      ]),
    },
    {
      header: t('fileStorage.code'),
      accessorKey: 'code',
      size: 180,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    {
      header: t('fileStorage.provider'),
      accessorKey: 'provider',
      size: 180,
      cell: ({ row }) => h('span', { class: 'row-inline gap-tight' }, [
        h('span', options.providerLabel(row.original.provider)),
        row.original.providerAvailable
          ? null
          : h('span', {
              class: [BADGE_BASE_CLASS, TONE_CLASS.destructive],
            }, t('fileStorage.providerUnavailable')),
      ]),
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

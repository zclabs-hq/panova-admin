import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { MessageTemplateResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { sourceTagClass } from '@panova/framework/components/message'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { toDisplayText } from '@panova/utils/display'
import { h } from 'vue'
import { localeLabelKey } from '../shared/template-form'

/**
 * 消息模板列表的列，使用它的场景由页面插槽渲染并标出默认模板；预置模板和租户看到的平台模板加标记，语言标出默认语言
 *
 * @param t 翻译函数
 * @returns 表格列
 */
export function createMessageTemplateColumns(t: I18nFn): DataTableColumn<MessageTemplateResult>[] {
  return [
    {
      accessorKey: 'name',
      header: t('page.system.messageTemplate.form.name'),
      size: 220,
      enableSorting: false,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => (!row.original.preset && !row.original.readonly
        ? h('span', { class: 'font-medium' }, row.original.name)
        : h('span', { class: 'row-inline gap-tight min-w-0' }, [
            h('span', { class: 'truncate font-medium' }, row.original.name),
            h('span', {
              class: [
                BADGE_BASE_CLASS,
                sourceTagClass(false),
              ],
            }, row.original.preset
              ? t('page.system.messageTemplate.presetBadge')
              : t('page.system.messageTemplate.platformBadge')),
          ])),
    },
    {
      accessorKey: 'code',
      header: t('page.system.messageTemplate.form.code'),
      size: 220,
      enableSorting: false,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', { class: 'font-mono text-description-muted' }, row.original.code),
    },
    {
      accessorKey: 'scenes',
      header: t('page.system.messageTemplate.column.scenes'),
      size: 280,
      enableSorting: false,
      meta: { align: 'left', headerAlign: 'center' },
    },
    {
      accessorKey: 'locales',
      header: t('page.system.messageTemplate.column.locales'),
      size: 200,
      enableSorting: false,
      cell: ({ row }) => row.original.locales
        .map((locale) => {
          const name = t(localeLabelKey(locale))

          return locale === row.original.defaultLocale
            ? t('page.system.messageTemplate.defaultLocale', { name })
            : name
        })
        .join(t('common.listSeparator')),
    },
    {
      accessorKey: 'remark',
      header: t('fields.remark'),
      size: 200,
      enableSorting: false,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => toDisplayText(row.original.remark),
    },
    {
      accessorKey: 'updatedAt',
      header: t('common.updatedAt'),
      size: 170,
      enableSorting: false,
      cell: ({ row }) => h('span', { class: 'text-description-muted whitespace-nowrap' }, formatDisplayDateTime(row.original.updatedAt)),
    },
    actionsColumn(t, { size: 120 }),
  ]
}

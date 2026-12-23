import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { SysUserRow } from '@panova/framework/service/api'
import { actionsColumn, createdAtColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { Avatar, AvatarFallback, AvatarImage } from '@panova/ui/components/ui/avatar'
import { getAvatarInitial, getUserDisplayName, toDisplayText } from '@panova/utils/display'
import { h } from 'vue'

/**
 * 创建平台账号运维表格列，不展示租户组织归属
 * @param t 当前语言的翻译函数
 * @param statusDict 启停状态字典
 */
export function createUserColumns(t: I18nFn, statusDict: UseDictReturn): DataTableColumn<SysUserRow>[] {
  return [
    {
      header: t('fields.account'),
      accessorKey: 'account',
      size: 120,
      meta: {
        align: 'left',
        headerAlign: 'center',
        cellClass: 'font-medium',
        ellipsis: true,
      },
    },
    {
      header: t('fields.realName'),
      accessorKey: 'realName',
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
      cell: ({ row }) => {
        const user = row.original

        const avatarName = getUserDisplayName(user)

        return h('div', { class: 'row min-w-0 gap-tight' }, [
          h(Avatar, { class: 'size-control-tight' }, () => [
            user.avatar
              ? h(AvatarImage, { src: user.avatar, alt: avatarName })
              : null,
            h(AvatarFallback, { class: 'text-xs' }, () => getAvatarInitial(avatarName)),
          ]),
          h('span', { class: 'min-w-0 truncate text-sm' }, toDisplayText(user.realName)),
        ])
      },
    },
    {
      header: t('fields.nickname'),
      accessorKey: 'nickname',
      size: 120,
      meta: {
        align: 'left',
        headerAlign: 'center',
        cellClass: 'text-description-muted',
        ellipsis: true,
      },
    },
    {
      header: t('fields.email'),
      accessorKey: 'email',
      size: 180,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    {
      header: t('fields.phone'),
      accessorKey: 'phone',
      size: 140,
      meta: {
        align: 'left',
        headerAlign: 'center',
      },
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 80,
      cell: ({ row }) => renderDictBadge(statusDict, row.original.status),
    },
    {
      header: t('page.system.user.lastLoginIp'),
      accessorKey: 'lastLoginIp',
      size: 130,
      meta: {
        ellipsis: true,
        cellClass: 'text-description-muted',
      },
    },
    {
      header: t('page.system.user.lastLoginTime'),
      accessorKey: 'lastLoginTime',
      meta: { ellipsis: true },
      size: 160,
      cell: ({ row }) => h('span', { class: 'text-description-muted whitespace-nowrap' }, formatDisplayDateTime(row.original.lastLoginTime)),
    },
    createdAtColumn(t, { size: 160 }),
    actionsColumn(t, { size: 200 }),
  ]
}

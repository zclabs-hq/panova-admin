import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { SysUserRow } from '@panova/framework/service/api'
import { actionsColumn, createdAtColumn } from '@panova/framework/components/data-table'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { Avatar, AvatarFallback, AvatarImage } from '@panova/ui/components/ui/avatar'
import { getAvatarInitial, getUserDisplayName, toDisplayText } from '@panova/utils/display'
import { h } from 'vue'

/**
 * 创建租户用户表格列，交互列交给组件插槽渲染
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
        ellipsis: true,
      },
    },
    {
      header: t('fields.realName'),
      accessorKey: 'realName',
      meta: {
        ellipsis: true,
      },
      cell: ({ row }) => {
        const user = row.original

        const avatarName = getUserDisplayName(user)

        return h('div', { class: 'row-center min-w-0 gap-tight' }, [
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
        ellipsis: true,
      },
      cell: ({ row }) => h('span', { class: 'text-description-muted' }, toDisplayText(row.original.nickname)),
    },
    {
      header: t('fields.email'),
      accessorKey: 'email',
      size: 180,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    {
      header: t('fields.phone'),
      accessorKey: 'phone',
      size: 140,
      meta: { align: 'left', headerAlign: 'center' },
    },
    {
      // 状态对应当前租户的成员关系
      header: t('common.status'),
      accessorKey: 'memberStatus',
      size: 80,
      cell: ({ row }) => renderDictBadge(statusDict, row.original.status),
    },
    createdAtColumn(t, { size: 180 }),
    actionsColumn(t, { size: 140 }),
  ]
}

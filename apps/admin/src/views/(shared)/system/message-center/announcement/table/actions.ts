import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { AnnouncementResult } from '@panova/framework/service/api'
import { CalendarX, ChartColumn, Pencil, Repeat, Send, Trash, Undo2 } from '@lucide/vue'
import { ANNOUNCEMENT_REPUBLISH_STATUSES, ANNOUNCEMENT_STATUS } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 公告行操作的配置 */
export interface AnnouncementRowActionOptions {
  /** 编辑公告 */
  onEdit: (row: AnnouncementResult) => void
  /** 发布公告 */
  onPublish: (row: AnnouncementResult) => void
  /** 取消预约发布 */
  onCancelSchedule: (row: AnnouncementResult) => void
  /** 查看阅读情况 */
  onStats: (row: AnnouncementResult) => void
  /** 撤回公告 */
  onWithdraw: (row: AnnouncementResult) => void
  /** 再次发布 */
  onRepublish: (row: AnnouncementResult) => void
  /** 删除草稿 */
  onDelete: (row: AnnouncementResult) => void
}

/** 可以编辑的状态，过期和撤回的公告只能再次发布 */
const EDITABLE_STATUSES: readonly ANNOUNCEMENT_STATUS[] = Object.freeze([ANNOUNCEMENT_STATUS.DRAFT, ANNOUNCEMENT_STATUS.SCHEDULED, ANNOUNCEMENT_STATUS.PUBLISHED])

/**
 * 按公告状态提供编辑、发布、阅读情况和撤回等行操作，互斥流转共用一个位置
 *
 * @param t 翻译函数
 * @param options 各操作的回调
 * @returns 行操作配置
 */
export function createAnnouncementRowActions(
  t: I18nFn,
  options: AnnouncementRowActionOptions,
): DataTableRowAction<AnnouncementResult>[] {
  const authStore = useAuthStore()

  /**
   * 状态不在列表中或没有权限时隐藏
   *
   * @param statuses 显示该操作的状态
   * @param permission 需要的权限
   * @returns 行是否隐藏该操作
   */
  const hiddenUnless = (statuses: readonly ANNOUNCEMENT_STATUS[], permission: string) =>
    (row: AnnouncementResult) => !statuses.includes(row.status) || !authStore.hasPerm(permission)

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:announcement:update'),
      disabled: row => !EDITABLE_STATUSES.includes(row.status) && t('page.system.announcement.disabledReason.edit'),
      onClick: row => options.onEdit(row),
    },
    // 发布、取消预约、撤回和再次发布按状态互斥，每行只出现其一
    {
      key: 'publish',
      tip: t('page.system.announcement.publish'),
      icon: Send,
      hidden: hiddenUnless([ANNOUNCEMENT_STATUS.DRAFT], 'sys:announcement:publish'),
      onClick: row => options.onPublish(row),
    },
    {
      key: 'cancelSchedule',
      tip: t('page.system.announcement.cancelSchedule'),
      icon: CalendarX,
      hidden: hiddenUnless([ANNOUNCEMENT_STATUS.SCHEDULED], 'sys:announcement:publish'),
      onClick: row => options.onCancelSchedule(row),
    },
    {
      key: 'withdraw',
      tip: t('page.system.announcement.withdraw'),
      icon: Undo2,
      destructive: true,
      hidden: hiddenUnless([ANNOUNCEMENT_STATUS.PUBLISHED], 'sys:announcement:withdraw'),
      onClick: row => options.onWithdraw(row),
    },
    {
      key: 'republish',
      tip: t('page.system.announcement.republish'),
      icon: Repeat,
      hidden: hiddenUnless(ANNOUNCEMENT_REPUBLISH_STATUSES, 'sys:announcement:create'),
      onClick: row => options.onRepublish(row),
    },
    {
      key: 'stats',
      tip: t('page.system.announcement.stats.open'),
      icon: ChartColumn,
      // 没发布过的公告没有阅读数据
      hidden: row => row.publishedAt == null || !authStore.hasPerm('sys:announcement:stats'),
      onClick: row => options.onStats(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:announcement:delete'),
      // 只有草稿能删除，发布过的公告用撤回
      disabled: row => row.status !== ANNOUNCEMENT_STATUS.DRAFT && t('page.system.announcement.disabledReason.delete'),
      onClick: row => options.onDelete(row),
    },
  ]
}

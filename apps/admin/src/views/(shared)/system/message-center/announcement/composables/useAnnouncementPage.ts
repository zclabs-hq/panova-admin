import type { TABLE_KEY } from '@panova/framework/constants'
import type { AnnouncementResult, AnnouncementSearchParams } from '@panova/framework/service/api'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import {
  fetchAnnouncementCancelSchedule,
  fetchAnnouncementDelete,
  fetchAnnouncementPage,
  fetchAnnouncementPublish,
  fetchAnnouncementRepublish,
} from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { createAnnouncementRowActions } from '../table/actions'
import { createAnnouncementColumns } from '../table/columns'
import { useAnnouncementEditor } from './useAnnouncementEditor'
import { useAnnouncementStats } from './useAnnouncementStats'
import { useAnnouncementWithdraw } from './useAnnouncementWithdraw'

/** 页面入口配置 */
export interface UseAnnouncementPageOptions {
  /** 公告列表的列布局标识 */
  tableKey: TABLE_KEY
  /** 阅读情况人员名单的列布局标识 */
  readerTableKey: TABLE_KEY
  /** 能否投放到租户，只有平台后台的公告可以 */
  targetTenants: boolean
}

/**
 * 公告管理页：平台与租户工作区共用，投放到租户的能力由入口决定
 *
 * @param options 两端入口传入的表格标识和投放能力
 * @returns 页面状态与操作
 */
export function useAnnouncementPage(options: UseAnnouncementPageOptions) {
  const { t } = useI18n()

  /** 阅读要求字典 */
  const readRequirementDict = useDict(DICT_TYPE.ANNOUNCEMENT_READ_REQUIREMENT)

  /** 服务端分页查询与搜索状态 */
  const table = useServerDataTable<AnnouncementResult, AnnouncementSearchParams>({
    tableKey: options.tableKey,
    fetchPage: fetchAnnouncementPage,
    defaultSearchParams: () => ({
      title: '',
      announcementNo: '',
      sectionCode: '',
      status: '',
    }),
    columns: computed(() => createAnnouncementColumns(t, readRequirementDict)),
    showIndex: false,
  })

  /** 刷新列表 */
  const refresh = () => table.refresh()

  /** 编辑抽屉 */
  const editor = useAnnouncementEditor({ targetTenants: options.targetTenants, onSaved: refresh })

  /** 阅读情况 */
  const stats = useAnnouncementStats(options.readerTableKey)

  /** 撤回 */
  const withdraw = useAnnouncementWithdraw(refresh)

  /** 发布草稿；有将来的定时发布时间时进入预约 */
  const publish = useConfirmAction<AnnouncementResult>({
    api: row => fetchAnnouncementPublish(row.id, row.version),
    message: row => row?.scheduledAt
      ? t('page.system.announcement.publishScheduleConfirm', { name: row.title })
      : t('page.system.announcement.publishConfirm', { name: row?.title ?? '' }),
    successMessage: () => t('page.system.announcement.publishDone'),
    onSuccess: refresh,
  })

  /** 取消预约 */
  const cancelSchedule = useConfirmAction<AnnouncementResult>({
    api: row => fetchAnnouncementCancelSchedule(row.id, row.version),
    message: row => t('page.system.announcement.cancelScheduleConfirm', { name: row?.title ?? '' }),
    successMessage: () => t('page.system.announcement.cancelScheduleDone'),
    onSuccess: refresh,
  })

  /** 删除草稿 */
  const remove = useConfirmAction<AnnouncementResult>({
    api: row => fetchAnnouncementDelete(row.id, row.version),
    message: row => t('page.system.announcement.deleteConfirm', { name: row?.title ?? '' }),
    successMessage: () => t('common.deleteSuccess'),
    onSuccess: refresh,
  })

  /**
   * 再次发布：复制为新草稿后直接打开编辑
   *
   * @param row 已过期或已撤回的公告
   */
  async function handleRepublish(row: AnnouncementResult) {
    const id = await fetchAnnouncementRepublish(row.id, row.version)

    toast.success(t('page.system.announcement.republished'))
    await refresh()
    await editor.handleOpenEditSheet({ ...row, id })
  }

  /** 每行的操作 */
  const rowActions = computed(() => createAnnouncementRowActions(t, {
    onEdit: row => void editor.handleOpenEditSheet(row),
    onPublish: publish.handleOpenDialog,
    onCancelSchedule: cancelSchedule.handleOpenDialog,
    onStats: stats.handleOpenDialog,
    onWithdraw: withdraw.handleOpenDialog,
    onRepublish: row => void handleRepublish(row),
    onDelete: remove.handleOpenDialog,
  }))

  return {
    table,
    statusOptions: useDict(DICT_TYPE.ANNOUNCEMENT_STATUS).options,
    editor,
    stats,
    withdraw,
    publish,
    cancelSchedule,
    remove,
    rowActions,
  }
}

export type UseAnnouncementPageReturn = ReturnType<typeof useAnnouncementPage>

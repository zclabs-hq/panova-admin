import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { JobTaskResult } from '#/service/api'
import { FileCodeCorner, Pencil, Play, Power, PowerOff, Trash } from '@lucide/vue'
import { JOB_GLUE_TYPE, JOB_TRIGGER_STATUS } from '#/enums'

/** 任务操作只通过注入的页面回调执行 */
export interface JobRowActionOptions {
  /** 当前权限判断 */
  hasPerm: (permission: string) => boolean
  /** 写入或读取详情期间暂不接受其他操作 */
  busy: () => boolean
  /** 读取并编辑 */
  onEdit: (row: JobTaskResult) => Promise<void>
  /** 启停确认 */
  onStatusChange: (row: JobTaskResult) => void
  /** 手动执行表单 */
  onTrigger: (row: JobTaskResult) => void
  /** 源码编辑 */
  onGlue: (row: JobTaskResult) => void
  /** 删除确认 */
  onDelete: (row: JobTaskResult) => void
}

/**
 * 图标操作保留提示与权限，启停使用明确的目标动作
 *
 * @param t 当前语言文案
 * @param options 页面授权及业务操作
 * @returns 任务行操作配置
 */
export function createJobRowActions(t: I18nFn, options: JobRowActionOptions): DataTableRowAction<JobTaskResult>[] {
  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !options.hasPerm('job:task:update'),
      disabled: options.busy,
      onClick: options.onEdit,
    },
    {
      key: 'start',
      tip: t('page.job.start'),
      icon: Power,
      hidden: row => row.triggerStatus === JOB_TRIGGER_STATUS.RUNNING || !options.hasPerm('job:task:start'),
      disabled: options.busy,
      onClick: options.onStatusChange,
    },
    {
      key: 'stop',
      tip: t('page.job.stop'),
      icon: PowerOff,
      hidden: row => row.triggerStatus !== JOB_TRIGGER_STATUS.RUNNING || !options.hasPerm('job:task:stop'),
      disabled: options.busy,
      onClick: options.onStatusChange,
    },
    {
      key: 'trigger',
      tip: t('page.job.trigger'),
      icon: Play,
      hidden: () => !options.hasPerm('job:task:trigger'),
      disabled: options.busy,
      onClick: options.onTrigger,
    },
    {
      key: 'glue',
      tip: t('page.job.glue'),
      icon: FileCodeCorner,
      // BEAN 模式的任务代码在执行器里，没有 GLUE 源码
      hidden: row => row.glueType === JOB_GLUE_TYPE.BEAN || !options.hasPerm('job:glue:read'),
      disabled: options.busy,
      onClick: options.onGlue,
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !options.hasPerm('job:task:delete'),
      disabled: options.busy,
      onClick: options.onDelete,
    },
  ]
}

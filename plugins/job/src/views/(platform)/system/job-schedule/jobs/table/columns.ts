import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { JobGroupResult, JobTaskResult } from '#/service/api'
import { CircleCheck, CircleMinus } from '@lucide/vue'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { h } from 'vue'
import { JOB_SCHEDULE_TYPE, JOB_TRIGGER_STATUS } from '#/enums'
import { parseJobInterval } from '../shared'

/** 任务列表用到的字典 */
export interface JobColumnDicts {
  /** 调度类型 */
  scheduleType: UseDictReturn
  /** 运行模式 */
  glueType: UseDictReturn
  /** 调度状态 */
  triggerStatus: UseDictReturn
}

/**
 * 任务列展示调度配置，操作列保留足够宽度，不受旧的窄列配置影响
 * @param t 当前语言文案
 * @param groups 可访问执行器，用于显示名称
 * @param compact 小屏使用折叠后的操作列宽度
 * @param dicts 调度类型、运行模式和调度状态字典
 * @param onOpenRecords 点任务名查看它的执行记录；没有查看执行记录的权限时不传，任务名只显示文字
 */
export function createJobColumns(
  t: I18nFn,
  groups: JobGroupResult[],
  compact: boolean,
  dicts: JobColumnDicts,
  onOpenRecords?: (row: JobTaskResult) => void,
): DataTableColumn<JobTaskResult>[] {
  const groupNames = new Map(groups.map(group => [group.id, group.name]))

  // 桌面平铺三个图标加更多菜单，小屏为一个图标加更多菜单
  const actionWidth = compact ? 88 : 140

  return [
    {
      accessorKey: 'id',
      header: 'ID',
      size: 64,
      minSize: 56,
    },
    {
      accessorKey: 'name',
      header: t('page.job.jobName'),
      size: 160,
      minSize: 140,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => onOpenRecords
        ? h(PlainButton, {
            class: 'max-w-full truncate font-medium text-primary hover:underline',
            title: t('route.system.jobLogs'),
            // 阻止冒泡，避免同时触发行点击
            onClick: (event: MouseEvent) => {
              event.stopPropagation()
              onOpenRecords(row.original)
            },
          }, () => row.original.name)
        : h('span', { class: 'font-medium' }, row.original.name),
    },
    {
      accessorKey: 'jobGroup',
      header: t('page.job.executor'),
      size: 110,
      meta: { ellipsis: true },
      cell: ({ row }) => groupNames.get(row.original.jobGroup) ?? String(row.original.jobGroup),
    },
    {
      id: 'scheduleType',
      accessorKey: 'scheduleConf',
      header: t('page.job.schedule'),
      size: 130,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => {
        // 固定间隔换算单位，其他调度配置按原文本显示
        const isFixedRate = row.original.scheduleType === JOB_SCHEDULE_TYPE.FIX_RATE

        let schedule = row.original.scheduleConf || EMPTY_VALUE_PLACEHOLDER
        if (isFixedRate) {
          const interval = parseJobInterval(row.original.scheduleConf)

          schedule = `${interval.amount} ${t(`page.job.intervalUnits.${interval.unit}`)}`
        }

        return h('div', { class: 'col gap-1' }, [
          h('span', { class: 'text-caption-muted' }, dicts.scheduleType.label(row.original.scheduleType)),
          h('span', {
            class: isFixedRate ? 'text-sm' : 'font-mono text-xs',
          }, schedule),
        ])
      },
    },
    {
      accessorKey: 'glueType',
      header: t('page.job.mode'),
      size: 100,
      meta: { ellipsis: true },
      cell: ({ row }) => dicts.glueType.label(row.original.glueType),
    },
    {
      accessorKey: 'triggerStatus',
      header: t('common.status'),
      size: 96,
      minSize: 96,
      cell: ({ row }) => h('span', {
        class: [
          BADGE_BASE_CLASS,
          'gap-1',
          row.original.triggerStatus === JOB_TRIGGER_STATUS.RUNNING
            ? TONE_CLASS.success
            : TONE_CLASS.muted,
        ],
      }, [
        h(row.original.triggerStatus === JOB_TRIGGER_STATUS.RUNNING
          ? CircleCheck
          : CircleMinus, { 'class': 'size-3', 'aria-hidden': true }),
        dicts.triggerStatus.label(row.original.triggerStatus),
      ]),
    },
    {
      accessorKey: 'triggerNextTime',
      header: t('page.job.nextTime'),
      size: 160,
      meta: { ellipsis: true },
      cell: ({ row }) => h('span', { class: 'text-description-muted whitespace-nowrap' }, row.original.triggerNextTime > 0
        ? formatDateTime(Number(row.original.triggerNextTime))
        : EMPTY_VALUE_PLACEHOLDER),
    },
    actionsColumn<JobTaskResult>(t, { size: actionWidth, minSize: actionWidth }),
  ]
}

import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { SandboxUser } from './shared'
import { Eye, KeyRound, Pencil, Pin, PinOff, Power, RotateCcwClock, Trash } from '@lucide/vue'
import { t } from '@panova/framework/locales'
import { toast } from '@panova/ui/lib/toast'

/** 演示表格行操作的配置 */
export interface PlaygroundRowActionOptions {
  /** 判断该行当前是否已置顶 */
  isPinned: (row: SandboxUser) => boolean
  /** 在置顶和取消置顶之间切换 */
  onTogglePin: (row: SandboxUser) => void
  /** 在独立记录页中编辑该行 */
  onEdit: (row: SandboxUser) => void
  /** 在抽屉中查看该行的操作记录 */
  onOperations: (row: SandboxUser) => void
}

/**
 * 配置演示表格的行操作：切换置顶状态、查看操作记录、打开记录页编辑，其余操作只显示提示
 * 共 7 个可见操作，演示超过 4 个时平铺前 3 个、其余收进「更多」
 *
 * @param options 置顶判断及各行操作回调
 * @returns 查看、编辑、置顶、操作记录、分配角色、切换状态和删除操作
 */
export function createPlaygroundRowActions(
  options: PlaygroundRowActionOptions,
): DataTableRowAction<SandboxUser>[] {
  return [
    {
      key: 'view',
      label: '查看',
      icon: Eye,
      onClick: (row) => {
        toast.info(t('page.playground.table.viewUser', { name: row.name }))
      },
    },
    {
      key: 'edit',
      tip: '编辑',
      icon: Pencil,
      onClick: options.onEdit,
    },
    // 置顶与取消置顶按当前状态只显示其一，只占一个位置
    {
      key: 'pin',
      tip: '置顶',
      icon: Pin,
      hidden: options.isPinned,
      onClick: options.onTogglePin,
    },
    {
      key: 'unpin',
      tip: '取消置顶',
      icon: PinOff,
      hidden: row => !options.isPinned(row),
      onClick: options.onTogglePin,
    },
    {
      key: 'operations',
      tip: '操作记录',
      icon: RotateCcwClock,
      onClick: options.onOperations,
    },
    {
      key: 'assignRole',
      tip: '分配角色',
      icon: KeyRound,
      onClick: (row) => {
        toast.info(t('page.playground.table.assignRole', { name: row.name }))
      },
    },
    {
      key: 'toggleStatus',
      tip: '切换状态',
      icon: Power,
      onClick: (row) => {
        toast.info(t('page.playground.table.toggle', { name: row.name }))
      },
    },
    {
      key: 'delete',
      tip: '删除',
      icon: Trash,
      separator: true,
      destructive: true,
      onClick: (row) => {
        toast.warning(t('page.playground.table.removeUser', { name: row.name }))
      },
    },
  ]
}

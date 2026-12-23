import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { FileTemplateGroup, FileTemplateRecordRow } from '../shared'
import { CopyPlus, Download, Pencil, Plus, Trash, Undo2 } from '@lucide/vue'
import { createStatusToggleActions } from '@panova/framework/components/data-table'
import { FILE_TEMPLATE_TYPE } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { canAddGroupVariant, canDownloadRecord, toRecordRow } from '../shared'

/** 一条模板记录的行操作配置 */
export interface FileTemplateRecordRowActionOptions {
  /** 下载模板文件 */
  onDownload: (row: FileTemplateRecordRow) => void
  /** 编辑记录 */
  onEdit: (row: FileTemplateRecordRow) => void
  /** 启用或停用记录 */
  onStatusChange: (row: FileTemplateRecordRow, next: CommonStatus) => void
  /** 打开删除确认弹窗 */
  onDelete: (row: FileTemplateRecordRow) => void
  /** 记录是否在下载，下载中不能重复点击 */
  busy: (row: FileTemplateRecordRow) => boolean
}

/** 一组模板的行操作配置 */
export interface FileTemplateGroupRowActionOptions {
  /** 在单据或数据模板组内添加语言或格式 */
  onAddVariant: (group: FileTemplateGroup) => void
  /** 另存为本工作区模板 */
  onOverride: (group: FileTemplateGroup) => void
  /** 恢复继承模板 */
  onRestore: (group: FileTemplateGroup) => void
  /** 导入模板每组只有一条记录，操作按钮直接显示在主行 */
  recordActions: DataTableRowAction<FileTemplateRecordRow>[]
}

/**
 * 一条模板记录的操作：下载、编辑、启停和删除；只有本工作区的记录能改
 *
 * @param t 翻译函数
 * @param options 各操作的回调
 * @returns 行操作配置
 */
export function createFileTemplateRecordRowActions(
  t: I18nFn,
  options: FileTemplateRecordRowActionOptions,
): DataTableRowAction<FileTemplateRecordRow>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'download',
      tip: t('file.download'),
      icon: Download,
      hidden: row => !canDownloadRecord(row.group, row),
      disabled: row => options.busy(row),
      onClick: row => options.onDownload(row),
    },
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: row => !row.group.own || !authStore.hasPerm('sys:file-template:update'),
      onClick: row => options.onEdit(row),
    },
    ...createStatusToggleActions<FileTemplateRecordRow>({
      t,
      onChange: (row, next) => options.onStatusChange(row, next),
      hidden: row => !row.group.own || !authStore.hasPerm('sys:file-template:update'),
    }),
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: row => !row.group.own || !authStore.hasPerm('sys:file-template:delete'),
      onClick: row => options.onDelete(row),
    },
  ]
}

/**
 * 取出导入模板组中唯一的记录，其他类型返回 null
 *
 * @param group 模板组
 * @returns 带所在组的记录
 */
export function importRecord(group: FileTemplateGroup): Nullable<FileTemplateRecordRow> {
  const first = group.records[0]

  return first?.templateType === FILE_TEMPLATE_TYPE.IMPORT
    ? toRecordRow(group, first)
    : null
}

/**
 * 导入模板每组只有一条记录，直接在分组行显示这条记录的操作
 *
 * @param actions 记录操作
 * @returns 只在导入模板组显示的记录操作
 */
function toImportGroupActions(actions: DataTableRowAction<FileTemplateRecordRow>[]): DataTableRowAction<FileTemplateGroup>[] {
  return actions.map((action): DataTableRowAction<FileTemplateGroup> => ({
    key: action.key,
    tip: action.tip,
    icon: action.icon,
    destructive: action.destructive,
    hidden: (group) => {
      const row = importRecord(group)

      return !row || (action.hidden?.(row) ?? false)
    },
    disabled: (group) => {
      const row = importRecord(group)

      return row
        ? (action.disabled?.(row) ?? false)
        : true
    },
    onClick: (group, event) => {
      const row = importRecord(group)

      if (row) {
        return action.onClick?.(row, event)
      }
    },
  }))
}

/**
 * 模板组可以添加语言或格式、覆盖或恢复平台模板，导入模板的单条记录操作直接放在主行
 *
 * @param t 翻译函数
 * @param options 组操作的回调与导入组共用的记录操作
 * @returns 行操作配置
 */
export function createFileTemplateGroupRowActions(
  t: I18nFn,
  options: FileTemplateGroupRowActionOptions,
): DataTableRowAction<FileTemplateGroup>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'addVariant',
      tip: t('page.system.fileTemplate.addVariant'),
      icon: Plus,
      hidden: group => group.templateType === FILE_TEMPLATE_TYPE.IMPORT
        || !group.own
        || !authStore.hasPerm('sys:file-template:create')
        || !canAddGroupVariant(group),
      onClick: group => options.onAddVariant(group),
    },
    ...toImportGroupActions(options.recordActions),
    {
      key: 'override',
      tip: t('page.system.fileTemplate.override'),
      icon: CopyPlus,
      hidden: group => group.own || !authStore.hasPerm('sys:file-template:create'),
      onClick: group => options.onOverride(group),
    },
    {
      key: 'restore',
      tip: t('page.system.fileTemplate.restore'),
      icon: Undo2,
      destructive: true,
      hidden: group => !group.overriding || !authStore.hasPerm('sys:file-template:delete'),
      onClick: group => options.onRestore(group),
    },
  ]
}

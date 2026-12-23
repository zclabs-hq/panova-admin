import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { SysCustomFieldDefResult } from '@panova/framework/service/api'
import { actionsColumn, createdAtColumn } from '@panova/framework/components/data-table'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { h } from 'vue'

/** 自定义字段表格列配置选项 */
export interface CreateCustomFieldColumnsOptions {
  /** 字段类型字典 */
  fieldTypeDict: UseDictReturn
  /** 启停状态字典 */
  statusDict: UseDictReturn
  /** 业务实体编码到展示名称的映射 */
  entityLabelMap: ReadonlyMap<string, string>
}

/** 实体定义中以「是 / 否」展示的布尔列字段键 */
type CustomFieldBooleanKey = 'required' | 'showInTable' | 'filterable' | 'permissionControlled'

/**
 * 创建「是 / 否」布尔列
 *
 * @param header 列标题
 * @param key 布尔字段键
 * @param size 列宽
 * @param t 翻译函数
 * @returns 表格列定义
 */
function booleanBadgeColumn(
  header: string,
  key: CustomFieldBooleanKey,
  size: number,
  t: I18nFn,
): DataTableColumn<SysCustomFieldDefResult> {
  return {
    header,
    accessorKey: key,
    size,
    cell: ({ row }) => (row.original[key]
      ? t('common.yes')
      : t('common.no')),
  }
}

/**
 * 创建自定义字段管理表格列
 *
 * @param t 翻译函数
 * @param options 字典与业务实体名称映射
 * @returns 表格列定义列表
 */
export function createCustomFieldColumns(
  t: I18nFn,
  options: CreateCustomFieldColumnsOptions,
): DataTableColumn<SysCustomFieldDefResult>[] {
  return [
    {
      header: t('page.system.customField.entity'),
      accessorKey: 'entityCode',
      size: 140,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
      cell: ({ row }) => options.entityLabelMap.get(row.original.entityCode) ?? row.original.entityCode,
    },
    {
      header: t('page.system.customField.label'),
      accessorKey: 'label',
      size: 160,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
      cell: ({ row }) => h('span', { class: 'font-medium' }, row.original.label),
    },
    {
      header: t('page.system.customField.fieldKey'),
      accessorKey: 'fieldKey',
      size: 150,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
      cell: ({ row }) => h('span', { class: 'font-mono text-xs' }, row.original.fieldKey),
    },
    {
      header: t('page.system.customField.fieldType'),
      accessorKey: 'fieldType',
      size: 110,
      cell: ({ row }) => renderDictBadge(options.fieldTypeDict, row.original.fieldType),
    },
    booleanBadgeColumn(t('page.system.customField.required'), 'required', 90, t),
    booleanBadgeColumn(t('page.system.customField.showInTable'), 'showInTable', 100, t),
    booleanBadgeColumn(t('page.system.customField.filterable'), 'filterable', 100, t),
    booleanBadgeColumn(t('page.system.customField.permissionControlled'), 'permissionControlled', 110, t),
    {
      header: t('fields.sort'),
      accessorKey: 'sort',
      size: 80,
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 100,
      cell: ({ row }) => renderDictBadge(options.statusDict, row.original.status),
    },
    createdAtColumn(t, { size: 180 }),
    actionsColumn(t, { size: 140 }),
  ]
}

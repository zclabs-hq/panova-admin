import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { CodeRuleResult } from '@panova/framework/service/api'
import { ListOrdered, Pencil, Trash } from '@lucide/vue'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 规则行操作的配置 */
export interface CodeRuleRowActionOptions {
  /** 编辑规则 */
  onEdit: (row: CodeRuleResult) => void
  /** 查看生成记录 */
  onIssued: (row: CodeRuleResult) => void
  /** 删除规则 */
  onDelete: (row: CodeRuleResult) => void
}

/**
 * 规则行操作，含编辑、查看生成记录和删除；调整流水值在生成记录抽屉里
 *
 * @param t 翻译函数
 * @param options 各操作的回调
 * @returns 行操作配置
 */
export function createCodeRuleRowActions(
  t: I18nFn,
  options: CodeRuleRowActionOptions,
): DataTableRowAction<CodeRuleResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:code-rule:update'),
      onClick: row => options.onEdit(row),
    },
    {
      key: 'issued',
      tip: t('page.system.codeRule.issued.action'),
      icon: ListOrdered,
      hidden: () => !authStore.hasPerm('sys:code-rule:list'),
      onClick: row => options.onIssued(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:code-rule:delete'),
      onClick: row => options.onDelete(row),
    },
  ]
}

import type { TABLE_KEY } from '@panova/framework/constants'
import type { CodeRuleResult } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import type { CodeRuleFormValues } from '../shared/rule-form'
import { useDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction, useFormAction } from '@panova/framework/composables/table-page'
import {
  fetchCodeRuleCreate,
  fetchCodeRuleDelete,
  fetchCodeRuleList,
  fetchCodeRuleUpdate,
  fetchTenantCodeRuleCreate,
  fetchTenantCodeRuleDelete,
  fetchTenantCodeRuleList,
  fetchTenantCodeRuleUpdate,
} from '@panova/framework/service/api'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { omit } from 'es-toolkit'
import { computed, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { createCodeRuleRowActions } from '../table/actions'
import { createCodeRuleColumns } from '../table/columns'
import { useCodeRuleIssued } from './useCodeRuleIssued'
import { useCodeRuleLookups } from './useCodeRuleLookups'
import { useCodeRulePreview } from './useCodeRulePreview'
import { useCodeRuleSequence } from './useCodeRuleSequence'

/** 页面入口配置 */
export interface UseCodeRulePageOptions {
  /** 列布局标识 */
  tableKey: TABLE_KEY
  /** 维护的是否租户规则，false 为平台规则 */
  tenantRule: MaybeRefOrGetter<boolean>
  /** 平台代管租户规则时选中的租户 ID，没选租户时列表不加载；租户工作区不传，规则跟随当前租户 */
  tenantId?: MaybeRefOrGetter<string | undefined>
}

/**
 * 编码规则页面，含规则列表、编辑抽屉、设置流水值和删除确认，平台与租户工作区共用
 *
 * @param options 表格标识、规则类别和代管的租户
 * @returns 页面状态与操作
 */
export function useCodeRulePage(options: UseCodeRulePageOptions) {
  const { t } = useI18n()

  /** 保存或删除后刷新列表 */
  const queryClient = useQueryClient()

  /** 维护的是否租户规则 */
  const tenantRule = computed(() => toValue(options.tenantRule))

  /** 平台代管的租户 ID，只在入口传了租户且维护租户规则时有值 */
  const tenantId = computed(() => tenantRule.value
    ? toValue(options.tenantId)
    : undefined)

  /** 平台代管租户规则但还没选租户时不可用 */
  const ready = computed(() => !tenantRule.value || options.tenantId == null || tenantId.value != null)

  /** 查询缓存键前缀，随规则类别和租户变化 */
  const scope = computed(() => [
    'code-rule',
    tenantRule.value,
    tenantId.value ?? '',
  ])

  /** 当前规则列表 */
  const query = useQuery({
    queryKey: computed(() => [...scope.value, 'list']),
    queryFn: ({ signal }) => tenantRule.value
      ? fetchTenantCodeRuleList(tenantId.value, { signal })
      : fetchCodeRuleList({ signal }),
    enabled: ready,
    staleTime: 0,
  })

  /** 列表数据 */
  const rules = computed(() => query.data.value ?? [])

  /** 刷新列表 */
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: scope.value })
  }

  // 新增/编辑抽屉，租户规则只提交配置，平台规则整体提交
  const form = useFormAction<CodeRuleResult, CodeRuleFormValues>({
    create: value => tenantRule.value
      ? fetchTenantCodeRuleCreate({ ruleCode: value.ruleCode, config: value.config }, tenantId.value)
      : fetchCodeRuleCreate({
          ...value,
          ruleCode: value.ruleCode.trim(),
        }),
    update: (row, value) => {
      if (tenantRule.value) {
        return fetchTenantCodeRuleUpdate(
          {
            id: row.id,
            config: value.config,
            platformRuleId: row.platformRuleId,
            platformRuleVersion: row.platformRuleVersion,
            version: row.version,
          },
          tenantId.value,
        )
      }
      return fetchCodeRuleUpdate({
        id: row.id,
        ...omit(value, ['ruleCode']),
        version: row.version,
      })
    },
    onSuccess: refresh,
  })

  /** 抽屉里的日期格式、内置变量和平台规则候选 */
  const lookups = useCodeRuleLookups({
    open: form.open,
    tenantCreate: computed(() => tenantRule.value && form.mode.value === 'create'),
    scope,
    rules,
  })

  /** 抽屉里的规则预览 */
  const preview = useCodeRulePreview()

  /** 调整流水值弹窗，从生成记录抽屉打开 */
  const sequence = useCodeRuleSequence({ tenantId, scope })

  /** 生成记录抽屉 */
  const issued = useCodeRuleIssued({ tenantId, scope })

  /** 删除确认，平台规则提示连带删除租户规则，租户规则提示回到平台规则 */
  const remove = useConfirmAction<CodeRuleResult>({
    api: row => tenantRule.value
      ? fetchTenantCodeRuleDelete({ id: row.id, version: row.version }, tenantId.value)
      : fetchCodeRuleDelete({ id: row.id, version: row.version }),
    message: row => t(tenantRule.value ? 'page.system.codeRule.deleteConfirmTenant' : 'page.system.codeRule.deleteConfirmPlatform', { name: row?.displayName ?? '' }),
    successMessage: () => t('common.deleteSuccess'),
    onSuccess: refresh,
  })

  /** 本地数据表格 */
  const table = useDataTable<CodeRuleResult>({
    tableKey: options.tableKey,
    data: rules,
    columns: computed(() => createCodeRuleColumns(t)),
    rowId: row => row.id,
    showIndex: false,
    enableRowSelection: false,
    enableColumnFilters: false,
    enableSorting: false,
  })

  /** 为生成记录抽屉里正在查看的规则打开调整流水值弹窗 */
  function adjustSequence() {
    if (issued.rule.value) {
      sequence.handleOpenDialog(issued.rule.value)
    }
  }

  return {
    loading: computed(() => query.isFetching.value),
    table,
    form,
    lookups,
    preview,
    sequence,
    issued,
    adjustSequence,
    remove,
    rowActions: createCodeRuleRowActions(t, {
      onEdit: row => form.handleOpenEditSheet(row),
      onIssued: issued.handleOpenSheet,
      onDelete: remove.handleOpenDialog,
    }),
    ready,
    tenantRule,
    refresh,
  }
}

export type UseCodeRulePageReturn = ReturnType<typeof useCodeRulePage>

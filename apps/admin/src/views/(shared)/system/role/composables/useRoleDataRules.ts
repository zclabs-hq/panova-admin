import type { TABLE_KEY } from '@panova/framework/constants'
import type { ROLE_CODE } from '@panova/framework/enums'
import type { SysRoleResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import type { DataScopeDraft } from '../shared/data-scope-draft'
import type { RoleDataResourceRow } from '../shared/role-data-rules'
import { useDataTable } from '@panova/framework/components/data-table'
import { DEFAULT_PAGINATION } from '@panova/framework/constants'
import { fetchDataResources, fetchRoleDataRuleAssign, fetchRoleDataRules } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { isEqual } from 'es-toolkit'
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { mergeScopeDraft } from '../shared/data-scope-draft'
import { buildRoleDataRuleRows, buildRoleDataRuleSubmission, captureRoleDataScopes } from '../shared/role-data-rules'
import { createRoleDataRuleColumns } from '../table/data-rule-columns'
import { useRoleRuleSync } from './useRoleRuleSync'

/** 角色数据权限的配置状态 */
export type RoleDataRuleStatus = 'unconfigured' | 'configured' | 'unsaved' | 'builtin'

/** 两端入口传入的差异 */
export interface UseRoleDataRulesOptions {
  /** 表格布局标识 */
  tableKey: TABLE_KEY
  /** 当前后台内置管理员的角色编码，选中这个角色时数据权限只读展示 */
  builtinRoleCode: ROLE_CODE
}

/**
 * 合并资源目录与角色规则，分页和搜索只影响展示，保存始终提交完整草稿
 * @param role 当前选中角色
 * @param options 两端入口传入的表格标识和内置管理员角色编码
 */
export function useRoleDataRules(
  role: Ref<SysRoleResult | null | undefined>,
  options: UseRoleDataRulesOptions,
) {
  const { t } = useI18n()

  /** 判断当前用户是否可查看底层表名 */
  const authStore = useAuthStore()

  /** 选中当前后台的内置管理员时只读展示，不影响编辑其他角色 */
  const isBuiltinScope = computed(() => role.value?.code === options.builtinRoleCode)

  /** 表名只向平台管理员展示 */
  const canViewTableNames = computed(() => authStore.isPlatformAdmin)

  /** 搜索词和完整资源草稿 */
  const keyword = ref('')

  /** 当前角色全部资源行及其编辑草稿 */
  const rows = ref<RoleDataResourceRow[]>([])

  /** 最近一次已确认持久化的读写范围 */
  const savedScopes = shallowRef<ReturnType<typeof captureRoleDataScopes>>(new Map())

  /** 状态筛选只改变展示，不缩小保存范围 */
  const statusFilter = ref<RoleDataRuleStatus | '' | null>('')

  /** 状态筛选仅用于普通角色，内置权限由面板直接展示 */
  const statusOptions = computed<{ value: RoleDataRuleStatus, label: string }[]>(() => [
    {
      value: 'unconfigured',
      label: t('page.system.role.dataRuleStatus.unconfigured'),
    },
    {
      value: 'configured',
      label: t('page.system.role.dataRuleStatus.configured'),
    },
    {
      value: 'unsaved',
      label: t('page.system.role.dataRuleStatus.unsaved'),
    },
  ])

  /**
   * 比较当前草稿与最近一次成功加载或保存的规则
   * @param row 待判断的资源行
   */
  function getRowStatus(row: RoleDataResourceRow): RoleDataRuleStatus {
    if (isBuiltinScope.value)
      return 'builtin'

    const saved = savedScopes.value.get(row.code)

    if (saved && (!isEqual(row.read, saved.read) || !isEqual(row.write, saved.write)))
      return 'unsaved'
    return row.persisted ? 'configured' : 'unconfigured'
  }

  /** 按关键词和状态筛选当前展示行 */
  const visibleRows = computed(() => {
    const search = keyword.value.trim().toLowerCase()

    return rows.value.filter(row => (!statusFilter.value || getRowStatus(row) === statusFilter.value)
      && (!search || [
        row.label,
        row.code,
        canViewTableNames.value
          ? row.tableName ?? ''
          : '',
      ].some(value => value.toLowerCase().includes(search))))
  })

  /** 平台管理员可额外看到数据表名列 */
  const columns = computed(() => createRoleDataRuleColumns(t, { showTableName: canViewTableNames.value }))

  /** 表格分页仅控制显示，提交仍使用全部 rows */
  const tableCtx = useDataTable<RoleDataResourceRow>({
    tableKey: options.tableKey,
    data: visibleRows,
    columns,
    rowId: row => row.code,
    showIndex: false,
    enableRowSelection: false,
    enableSorting: false,
    enableColumnFilters: false,
    paginationMode: 'client',
    initialPagination: { pageIndex: 0, pageSize: DEFAULT_PAGINATION.PAGE_SIZE },
    enabled: computed(() => Boolean(role.value?.id)),
  })

  /** 资源目录与角色规则的加载、保存流程，须在 reset 用到的表格状态之后创建 */
  const { loading, saving, loadError, canEdit, load, save } = useRoleRuleSync(role, {
    // 并行读取资源目录和角色规则，资源顺序由后端决定
    fetch: roleId => Promise.all([
      fetchDataResources(),
      fetchRoleDataRules(roleId),
    ]),
    getVersion: ([, dataRules]) => dataRules.version,
    // 记录已保存的规则用于比较
    apply: ([resources, dataRules]) => {
      rows.value = buildRoleDataRuleRows(resources, dataRules.rules)
      savedScopes.value = captureRoleDataScopes(rows.value)
      tableCtx.resetPagination()
    },
    reset: () => {
      keyword.value = ''
      statusFilter.value = ''
      rows.value = []
      savedScopes.value = new Map()
      tableCtx.resetPagination()
    },
    getDraft: () => rows.value,
  })

  /**
   * 更新指定资源的读或写草稿
   * @param code 资源编码
   * @param action 读写动作
   * @param patch 本次编辑的范围字段
   */
  function handleScopeChange(code: string, action: 'read' | 'write', patch: Partial<DataScopeDraft>) {
    if (!canEdit.value || isBuiltinScope.value)
      return

    rows.value = rows.value.map(row => row.code === code
      ? {
          ...row,
          [action]: mergeScopeDraft(row[action], patch),
        }
      : row)
  }

  /** 提交完整草稿，成功后仅更新发起保存时的编辑内容 */
  async function handleSave() {
    // 1. 检查当前角色和完整草稿，搜索及分页不缩小保存范围
    if (!canEdit.value || isBuiltinScope.value)
      return

    const { rules, issue } = buildRoleDataRuleSubmission(rows.value)

    if (issue) {
      toast.error(t(issue === 'empty_filter'
        ? 'page.system.role.dataScopeSubmitEmptyFilter'
        : 'page.system.role.dataScopeSubmitEmptyIds'))
      return
    }

    // 2. 固定本次编辑内容，独立保存本次提交的规则，成功后用于判断后续编辑是否已保存
    const submittedRows = rows.value

    const submittedScopes = captureRoleDataScopes(submittedRows)

    // 3. 按角色登记保存请求，成功后只更新仍对应本次编辑的页面
    await save((roleId, version) => fetchRoleDataRuleAssign({ roleId, rules, version }), () => {
      // 未配置的 NONE 行继续保持未配置状态
      const savedCodes = new Set(rules.map(rule => rule.resourceCode))

      rows.value = submittedRows.map(row => ({
        ...row,
        persisted: savedCodes.has(row.code),
      }))
      savedScopes.value = submittedScopes
    })
  }

  watch([keyword, statusFilter], () => tableCtx.resetPagination())

  onScopeDispose(() => {
    rows.value = []
  })

  return {
    table: tableCtx.table,
    canViewTableNames,
    isBuiltinScope,
    keyword,
    statusFilter,
    statusOptions,
    rows,
    loading,
    saving,
    loadError,
    getRowStatus,
    load,
    handleScopeChange,
    handleSave,
  }
}

export type UseRoleDataRulesReturn = ReturnType<typeof useRoleDataRules>

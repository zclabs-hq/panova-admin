import type { TableFilterSettingsContext, TableFilterSettingsForm } from '@panova/framework/components/data-table'
import type {
  TableFilterFieldCandidateResult,
  TableFilterFieldConfigurationResult,
  TableFilterFieldCreateParams,
} from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import { cloneFilterPayload, isFilterOperator } from '@panova/framework/components/data-table'
import { COMMON_STATUS, FILTER_OPTION_TYPE, FILTER_SUBMIT_TARGET, FILTER_VALUE_KIND } from '@panova/framework/enums'
import { toInstantFilterValue } from '@panova/framework/lib/dayjs'
import {
  fetchTableFilterDictionaryItems,
  fetchTableFilterDictionaryPage,
  fetchTableFilterFieldCandidates,
  fetchTableFilterFieldCreate,
  fetchTableFilterFieldStatus,
  fetchTableFilterFieldUpdate,
} from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { isPresent } from '@panova/utils/value'
import { useQuery } from '@tanstack/vue-query'
import { computed, shallowRef, toValue } from 'vue'
import { useI18n } from 'vue-i18n'

interface UseTableFilterSettingsOptions {
  /** 当前表格标识 */
  tableKey: MaybeRefOrGetter<string>
  /** 保存成功后刷新运行时字段 */
  onSaved: () => Promise<void> | void
}

/**
 * 从候选字段生成设置表单
 * 已启用的字段以数据库配置为准，目录只限制可选范围
 *
 * @param field 当前表格的候选字段
 * @param displayOrder 首次启用时排到现有配置后面的顺序
 * @returns 可提交的设置表单
 */
function createFormFromCandidate(
  field: TableFilterFieldCandidateResult,
  displayOrder: number,
): TableFilterSettingsForm {
  const configuration = field.configuration

  if (configuration != null) {
    // 已启用字段以数据库配置为准，目录信息只负责限制可选范围
    return {
      fieldKey: field.fieldKey,
      fieldName: configuration.fieldName,
      i18nKey: configuration.i18nKey ?? '',
      allowedOperators: [...configuration.allowedOperators],
      defaultOperator: configuration.defaultOperator,
      valueSource: configuration.valueSource,
      valueSourceKey: configuration.valueSourceKey ?? '',
      filterActive: configuration.filterActive,
      basicBarVisible: configuration.basicBarVisible,
      basicBarPinned: configuration.basicBarPinned,
      queryRequired: configuration.queryRequired ?? COMMON_STATUS.DISABLED,
      basicBarWidth: configuration.basicBarWidth,
      basicBarMaxWidth: configuration.basicBarMaxWidth,
      defaultValue: cloneFilterPayload(configuration.defaultValue),
      displayOrder: configuration.displayOrder,
      submitTarget: configuration.submitTarget,
      dataScopeFilterable: configuration.submitTarget === FILTER_SUBMIT_TARGET.QUERY
        ? COMMON_STATUS.DISABLED
        : (configuration.dataScopeFilterable ?? COMMON_STATUS.DISABLED),
    }
  }

  // 首次启用时用目录给的建议值，保存前还能改
  return {
    fieldKey: field.fieldKey,
    fieldName: field.label,
    i18nKey: field.i18nKey ?? '',
    allowedOperators: [...field.allowedOperators],
    defaultOperator: field.defaultOperator,
    valueSource: field.valueSourceTypes[0] ?? FILTER_OPTION_TYPE.NONE,
    valueSourceKey: field.valueSourceKey ?? '',
    filterActive: COMMON_STATUS.ENABLED,
    basicBarVisible: field.basicBarVisible === true
      ? COMMON_STATUS.ENABLED
      : COMMON_STATUS.DISABLED,
    basicBarPinned: field.basicBarPinned === true
      ? COMMON_STATUS.ENABLED
      : COMMON_STATUS.DISABLED,
    queryRequired: field.queryRequired === true
      ? COMMON_STATUS.ENABLED
      : COMMON_STATUS.DISABLED,
    basicBarWidth: field.basicBarWidth ?? 2,
    basicBarMaxWidth: field.basicBarMaxWidth ?? 2,
    defaultValue: cloneFilterPayload(field.recommendedDefaultValue),
    displayOrder,
    submitTarget: field.submitTarget ?? FILTER_SUBMIT_TARGET.FILTER,
    dataScopeFilterable: COMMON_STATUS.DISABLED,
  }
}

/**
 * 将尚未保存配置的字段排在现有配置之后，排序间隔与启动同步保持为 10
 *
 * @param candidates 当前表格的候选字段
 * @returns 下一个可用的展示顺序
 */
function nextDisplayOrder(candidates: TableFilterFieldCandidateResult[]): number {
  let maxOrder = 0
  for (const field of candidates) {
    const order = field.configuration?.displayOrder

    if (typeof order === 'number' && order > maxOrder) {
      maxOrder = order
    }
  }
  return maxOrder + 10
}

/**
 * 把设置草稿整理为后端创建参数
 * 非字典来源显式清空来源键；查询参数不能参与授权过滤，因此强制关闭该标记
 * @param tableKey 字段配置所属表格身份
 * @param form 当前编辑表单的完整值
 * @param valueKind 运行时字段值类型，用于校验默认值
 */
function createFieldPayload(
  tableKey: string,
  form: TableFilterSettingsForm,
  valueKind?: string,
): TableFilterFieldCreateParams {
  const i18nKey = form.i18nKey.trim()

  return {
    tableKey,
    fieldKey: form.fieldKey,
    fieldName: form.fieldName,
    i18nKey: i18nKey.length === 0
      ? undefined
      : i18nKey,
    allowedOperators: form.allowedOperators,
    defaultOperator: form.defaultOperator,
    valueSource: form.valueSource,
    valueSourceKey: form.valueSource === FILTER_OPTION_TYPE.DICT
      ? form.valueSourceKey.trim()
      : null,
    filterActive: form.filterActive,
    basicBarVisible: form.basicBarVisible,
    basicBarPinned: form.basicBarPinned,
    queryRequired: form.queryRequired,
    basicBarWidth: form.basicBarWidth,
    basicBarMaxWidth: form.basicBarMaxWidth,
    defaultValue: (valueKind === FILTER_VALUE_KIND.DATETIME
      ? toInstantFilterValue(form.defaultValue)
      : form.defaultValue) ?? null,
    displayOrder: form.displayOrder,
    submitTarget: form.submitTarget,
    dataScopeFilterable: form.submitTarget === FILTER_SUBMIT_TARGET.QUERY
      ? COMMON_STATUS.DISABLED
      : form.dataScopeFilterable,
  }
}

/**
 * 管理当前表格的筛选字段设置，不提供跨 tableKey 列表；由 useTableFilter 创建并放入筛选上下文，供设置抽屉使用
 * @param options 表格身份、配置变更后的刷新回调与可用能力
 */
export function useTableFilterSettings(options: UseTableFilterSettingsOptions): TableFilterSettingsContext {
  const { t, te } = useI18n()

  /** 正在编辑的已保存字段配置，首次启用时为空 */
  const editingConfig = shallowRef<TableFilterFieldConfigurationResult>()

  /** 正在编辑的已保存字段 ID，创建时为空 */
  const editingId = computed(() => editingConfig.value?.id)

  /** 字段设置表单草稿，关闭后可清空 */
  const form = shallowRef<TableFilterSettingsForm>()

  /** 正在提交状态切换的字段 ID，避免重复操作 */
  const pendingFieldIds = shallowRef<ReadonlySet<string>>(new Set())

  /** 字段配置面板的打开状态及其更新入口 */
  const { state: open, setTrue: show, setValue: setOpen } = useBoolean()

  /** 字段编辑弹层的打开状态及其控制入口 */
  const { state: formOpen, setTrue: showForm, setFalse: hideForm, setValue: setFormOpen } = useBoolean()

  /** 字段配置保存状态，阻止重复提交 */
  const { state: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean()

  /** 当前正在配置的表格身份 */
  const tableKey = computed(() => toValue(options.tableKey))

  /** 表格字段候选目录查询，随面板打开状态加载 */
  const candidatesQuery = useQuery({
    queryKey: computed(() => ['table-filter-field-candidates', tableKey.value]),
    queryFn: ({ signal }) => fetchTableFilterFieldCandidates(tableKey.value, { signal }),
    enabled: computed(() => open.value && tableKey.value.length > 0),
  })

  /** 可用字典列表的查询状态 */
  const dictsQuery = useQuery({
    queryKey: computed(() => ['table-filter-settings-dicts']),
    queryFn: ({ signal }) => fetchTableFilterDictionaryPage({ pageNo: 1, pageSize: 100, status: `${COMMON_STATUS.ENABLED}` }, { signal }),
    enabled: computed(() => open.value),
  })

  /** 当前所选字典选项的查询状态 */
  const dictEntriesQuery = useQuery({
    queryKey: computed(() => ['table-filter-settings-dict-items', form.value?.valueSourceKey]),
    queryFn: ({ signal }) => fetchTableFilterDictionaryItems(form.value?.valueSourceKey ?? '', { signal }),
    enabled: computed(() => formOpen.value && form.value?.valueSource === FILTER_OPTION_TYPE.DICT && (form.value?.valueSourceKey.length ?? 0) > 0),
  })

  /** 合并持久化配置与运行时元数据后的候选字段 */
  const candidates = computed(() => (candidatesQuery.data.value ?? []).map((field) => {
    const i18nKey = [field.configuration?.i18nKey, field.i18nKey].find(isPresent)

    return {
      ...field,
      label: isPresent(i18nKey) && te(i18nKey)
        ? t(i18nKey)
        : (field.configuration?.fieldName ?? field.label),
    }
  }))

  /** 打开当前表格的设置面板 */
  function openSettings() {
    show()
  }

  /**
   * 打开启用或编辑表单
   * @param field 准备编辑的候选字段及其现有配置
   */
  function openFieldForm(field: TableFilterFieldCandidateResult) {
    form.value = createFormFromCandidate(field, nextDisplayOrder(candidates.value))
    editingConfig.value = field.configuration
    showForm()
  }

  /** 关闭行内编辑并放弃未保存的草稿 */
  function closeFieldForm() {
    hideForm()
    form.value = undefined
    editingConfig.value = undefined
  }

  /**
   * 同步行内编辑开关；关闭时放弃未保存的草稿
   * @param value 行内编辑是否展开
   */
  function setFieldFormOpen(value: boolean) {
    if (value) {
      setFormOpen(true)
      return
    }
    closeFieldForm()
  }

  /**
   * 合并更新设置表单
   * @param patch 准备合并到字段草稿的表单局部更新
   */
  function updateForm(patch: Partial<TableFilterSettingsForm>) {
    const current = form.value

    if (current == null) {
      return
    }
    form.value = {
      ...current,
      ...patch,
    }
  }

  /**
   * 修改可用条件时保证默认条件仍在选择范围内
   * @param operators 用户选择的允许操作符集合
   */
  function setOperators(operators: string[]) {
    const current = form.value

    if (current == null) {
      return
    }

    const nextOperators = operators.filter(isFilterOperator)

    updateForm({
      allowedOperators: nextOperators,
      defaultOperator: nextOperators.includes(current.defaultOperator)
        ? current.defaultOperator
        : nextOperators[0] ?? current.defaultOperator,
    })
  }

  /** 保存当前表格的字段配置 */
  async function submit() {
    const current = form.value

    if (saving.value || current == null || current.fieldKey.length === 0 || current.allowedOperators.length === 0) {
      return
    }

    startSaving()
    try {
      // 1. 整理提交载荷，按是否存在配置 ID 区分首次启用与更新配置
      const payload = createFieldPayload(tableKey.value, current, candidates.value.find(field => field.fieldKey === current.fieldKey)?.valueKind)

      if (editingConfig.value == null) {
        await fetchTableFilterFieldCreate(payload)
        toast.success(t('advancedFilter.fieldEnabled'))
      }
      else {
        // 更新接口不需要重复提交的表格身份与字段键
        const { tableKey: _tableKey, fieldKey: _fieldKey, ...updatePayload } = payload

        await fetchTableFilterFieldUpdate(editingConfig.value.id, {
          ...updatePayload,
          version: editingConfig.value.version,
        })
        toast.success(t('advancedFilter.configUpdated'))
      }

      // 2. 关闭表单并同时刷新候选目录缓存与业务页面筛选元数据
      closeFieldForm()
      await candidatesQuery.refetch()
      await options.onSaved()
    }
    finally {
      stopSaving()
    }
  }

  /**
   * 启用或停用一条字段配置
   * @param field 需要切换启用状态的候选字段
   */
  async function toggleEnabled(field: TableFilterFieldCandidateResult) {
    const configuration = field.configuration

    if (configuration == null || pendingFieldIds.value.has(configuration.id)) {
      return
    }

    pendingFieldIds.value = new Set([...pendingFieldIds.value, configuration.id])
    try {
      const status = configuration.filterActive === COMMON_STATUS.ENABLED
        ? COMMON_STATUS.DISABLED
        : COMMON_STATUS.ENABLED

      await fetchTableFilterFieldStatus(configuration.id, status)

      toast.success(status === COMMON_STATUS.ENABLED
        ? t('advancedFilter.fieldEnabled')
        : t('advancedFilter.fieldDisabled'))

      await candidatesQuery.refetch()
      await options.onSaved()
    }
    finally {
      // Set 需要换一个实例，Vue 才能通知对应行恢复可操作状态
      const next = new Set(pendingFieldIds.value)

      next.delete(configuration.id)
      pendingFieldIds.value = next
    }
  }

  return {
    open,
    setOpen,
    openSettings,
    formOpen,
    setFormOpen: setFieldFormOpen,
    hideForm: closeFieldForm,
    form,
    editingId,
    candidates,
    candidatesLoading: candidatesQuery.isLoading,
    candidatesError: computed(() => candidatesQuery.error.value),
    retryCandidates: () => candidatesQuery.refetch(),
    dicts: computed(() => dictsQuery.data.value?.data ?? []),
    dictEntries: computed(() => dictEntriesQuery.data.value ?? []),
    saving,
    openFieldForm,
    updateForm,
    setOperators,
    submit,
    toggleEnabled,
    isFieldPending: (id: string) => pendingFieldIds.value.has(id),
  }
}

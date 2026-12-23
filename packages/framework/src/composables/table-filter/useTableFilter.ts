import type { TableFilterContext, TableFilterSetupContext } from '@panova/framework/components/data-table'
import type {
  FilterGroup,
  FilterViewType,
  TableFilterFieldResult,
  TableViewConfig,
  UserTableViewResult,
} from '@panova/framework/service/api'
import {
  cloneFilterPayload,
  collectQueryParams,
  createEmptyFilter,
  createSortableFieldKeys,
  filterSignature,
  mergeRequiredFilter,
  missingRequiredField,
  normalizeFilter,
  requiredOnlyFilter,
  serializeDraft,
  stripQueryFields,
  toTableSortRules,
} from '@panova/framework/components/data-table'
import { FILTER_VIEW_TYPE } from '@panova/framework/enums'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBasicTableFilter } from './useBasicTableFilter'
import { useSavedTableViews } from './useSavedTableViews'
import { useTableFilterDraft } from './useTableFilterDraft'
import { useTableFilterLifecycle } from './useTableFilterLifecycle'
import { useTableFilterOptions } from './useTableFilterOptions'
import { useTableFilterSettings } from './useTableFilterSettings'

/**
 * 组装一张表的筛选上下文：字段、草稿、个人视图和选项
 * 应用层负责请求和保存视图，DataTable 使用组装好的状态和操作
 *
 * @param options 表格身份、筛选能力、排序状态和查询通知回调
 * @returns 表格筛选完整上下文
 */
export function useTableFilter(options: TableFilterSetupContext): TableFilterContext {
  const { t } = useI18n()

  /** 当前表格是否支持高级表达式编辑 */
  const allowsAdvanced = options.capability === 'advanced'

  /** 当前表格开放的筛选字段列表 */
  const fields = shallowRef<TableFilterFieldResult[]>([])

  /** 基础或高级筛选模式 */
  const mode = shallowRef<FilterViewType>(FILTER_VIEW_TYPE.BASIC)

  /** 基础栏展示的字段键，顺序随个人视图保存 */
  const visibleFieldKeys = shallowRef<string[]>([])

  /** 当前选中的已保存个人视图 */
  const activeView = shallowRef<UserTableViewResult>()

  /** 已经应用到服务器请求的筛选表达式 */
  const appliedFilter = shallowRef<FilterGroup>()

  /** 基础栏编辑中的筛选草稿，与已应用查询分离 */
  const basicFilterDraft = shallowRef<FilterGroup>()

  /** 基础栏值的更新编号，程序写入值后通知控件同步输入 */
  const basicFillVersion = shallowRef(0)

  const { initialization } = options

  /** 后台刷新失败时查询仍保留旧数据，不能继续放行分页 */
  const metadataError = computed(() => initialization.error.value
    ?? (initialization.isSuccess.value && initialization.data.value?.filter == null
      ? new Error(t('advancedFilter.metadataLoadFailed'))
      : null))

  /** 字段失效或视图无法恢复时的提示 */
  const warning = shallowRef('')

  const metadataLoading = computed(() => initialization.isFetching.value)

  /** 表格筛选首次初始化完成标记 */
  const { state: initialized } = useBoolean()

  /** 用户修改筛选或排序后阻止延迟返回的默认视图覆盖当前条件 */
  const { state: defaultViewRestoreBlocked, setTrue: preventDefaultViewRestore } = useBoolean()

  /** 当前已应用状态对应的可保存视图快照，排序转换为服务端协议 */
  const currentViewConfig = computed<TableViewConfig>(() => ({
    visibleFieldKeys: mode.value === FILTER_VIEW_TYPE.BASIC
      ? [...visibleFieldKeys.value]
      : undefined,
    filter: appliedFilter.value ?? createEmptyFilter(),
    sorting: toTableSortRules(options.sorting.value),
  }))

  /** 当前表格个人视图的加载、保存与默认项管理 */
  const savedViews = useSavedTableViews({
    initialization,
    viewType: computed(() => mode.value),
    viewConfig: currentViewConfig,
    activeView,
  })

  /** 从字典缓存或字段自带的固定选项读取下拉选项 */
  const { getFieldOptions } = useTableFilterOptions()

  /** 当前表格可用的个人视图列表；未启用高级筛选时过滤掉高级视图 */
  const views = computed(() => {
    if (allowsAdvanced) {
      return savedViews.views.value
    }
    return savedViews.views.value.filter(view => view.viewType === FILTER_VIEW_TYPE.BASIC)
  })

  /** 高级筛选草稿及校验、增删节点操作 */
  const filterDraft = useTableFilterDraft({
    fields,
    appliedFilter,
    warning,
    onChanged: preventDefaultViewRestore,
  })

  /** 对外复用的草稿状态和操作入口，避免重复持有状态 */
  const {
    draft,
    validationErrors,
    missingValueKeys,
    validationFocusKey,
    firstValidationIssue,
    replaceFilterDraft,
    clearValidationFocus,
    clearFilterErrorFeedback,
    showValidation,
    hideValidation,
    showIssue,
    handleQueryError,
    addRule,
    addGroup,
    removeNode,
    reorderNodes,
    updateLogic,
    updateRuleField,
    updateRuleOperator,
    updateRuleValue,
  } = filterDraft

  /** 已应用表达式中尚未填写的必填字段 */
  const missingRequired = computed(() => missingRequiredField(appliedFilter.value, fields.value, t))

  /** 只有初始化筛选配置就绪且必填字段完整时允许查询，避免筛选初始化失败后发出无过滤请求 */
  const canQuery = computed(() =>
    initialized.value
    && initialization.isSuccess.value
    && initialization.fetchStatus.value === 'idle'
    && metadataError.value == null
    && missingRequired.value == null,
  )

  /** 必填错误优先于一般视图警告 */
  const visibleWarning = computed(() => missingRequired.value == null
    ? warning.value
    : t('advancedFilter.requiredQueryMissing', { label: missingRequired.value.label }))

  const fieldsByKey = computed(() => new Map(fields.value.map(field => [field.fieldKey, field])))

  /** 按用户选定顺序展示且仍存在于目录中的字段 */
  const visibleFields = computed(() => visibleFieldKeys.value
    .map(fieldKey => fieldsByKey.value.get(fieldKey))
    .filter((field): field is TableFilterFieldResult => field != null))

  /** 尚未加入基础栏的候选字段 */
  const addableFields = computed(() => {
    const visibleKeys = new Set(visibleFieldKeys.value)

    return fields.value.filter(field => !visibleKeys.has(field.fieldKey))
  })

  /** 从已应用筛选中提取的独立查询参数（QUERY 字段单独写入分页参数） */
  const queryParams = computed(() => collectQueryParams(appliedFilter.value, fields.value))

  /** 移除 QUERY 字段后提交的 FILTER 表达式，QUERY 字段作为独立请求参数提交 */
  const requestFilter = computed(() => stripQueryFields(appliedFilter.value, fields.value))

  /** 当前目录允许服务端排序的字段键 */
  const sortableFieldKeys = computed(() => createSortableFieldKeys(fields.value))

  /**
   * 当前模式里还没点查询的表达式
   * 草稿和已应用条件中的空根分组都按 undefined 处理，避免比较时误判为不同条件
   *
   * @returns 可比较的表达式；没有有效条件时为 undefined
   */
  function currentDraftFilter(): FilterGroup | undefined {
    if (mode.value === FILTER_VIEW_TYPE.BASIC) {
      return normalizeFilter(basicFilterDraft.value ?? createEmptyFilter())
    }
    if (draft.value.children.length === 0) {
      return undefined
    }
    return normalizeFilter(serializeDraft(draft.value))
  }

  /** 比较草稿和已应用的筛选表达式，不比较排序 */
  const hasUnappliedDraft = computed(() => filterSignature(currentDraftFilter(), []) !== filterSignature(appliedFilter.value, []))

  /** 相对选中视图的改动状态，包含已应用条件和未查询草稿，未选视图时为 false */
  const modified = computed(() => {
    if (activeView.value?.viewConfig == null) {
      return false
    }
    if (activeView.value.viewType !== mode.value) {
      return true
    }

    const currentVisible = currentViewConfig.value.visibleFieldKeys?.join(',') ?? ''

    const viewVisible = activeView.value.viewConfig.visibleFieldKeys?.join(',') ?? ''

    if (currentVisible !== viewVisible) {
      return true
    }

    const sorting = toTableSortRules(options.sorting.value)

    const viewSignature = filterSignature(
      normalizeFilter(activeView.value.viewConfig.filter),
      activeView.value.viewConfig.sorting,
    )

    const appliedSignature = filterSignature(appliedFilter.value, sorting)

    const draftSignature = filterSignature(currentDraftFilter(), sorting)

    return appliedSignature !== viewSignature || draftSignature !== viewSignature
  })

  /**
   * 当前模式里有没有可执行或正在填写的条件
   * 基础模式看草稿，用来决定重置能不能点、切模式要不要先确认
   */
  const hasFilledConditions = computed(() => {
    const applied = mode.value === FILTER_VIEW_TYPE.BASIC
      ? basicFilterDraft.value
      : appliedFilter.value

    if (applied != null && applied.children.length > 0) {
      return true
    }
    return draft.value.children.length > 0
  })

  /** 基础筛选栏读写、应用与栏位操作 */
  const basicFilter = useBasicTableFilter({
    fields,
    mode,
    visibleFieldKeys,
    appliedFilter,
    basicFilterDraft,
    basicFillVersion,
    draft,
    replaceFilterDraft,
    preventDefaultViewRestore,
    clearFilterErrorFeedback,
    hideValidation,
    showIssue,
    resetPagination: options.resetPagination,
  })

  /** 元数据加载、视图恢复与默认配置生命周期 */
  const lifecycle = useTableFilterLifecycle({
    initialization,
    allowsAdvanced,
    initialFilter: options.initialFilter,
    initialVisibleFieldKeys: options.initialVisibleFieldKeys,
    sorting: options.sorting,
    sortableFieldKeys,
    views,
    fields,
    mode,
    visibleFieldKeys,
    activeView,
    appliedFilter,
    basicFilterDraft,
    warning,
    draft,
    initialized,
    preventDefaultViewRestore,
    defaultViewRestoreBlocked,
    packFilledVisibleFields: basicFilter.packFilledVisibleFields,
    replaceFilterDraft,
    clearFilterErrorFeedback,
    showValidation,
    hideValidation,
    resetPagination: options.resetPagination,
  })

  /**
   * 切换模式并清空条件、退出当前视图；只支持基础模式时忽略高级模式请求
   *
   * @param next 目标模式
   */
  function switchMode(next: FilterViewType) {
    // 1. 目标模式不变或未开启高级筛选时直接忽略
    if (next === mode.value) {
      return
    }
    if (next === FILTER_VIEW_TYPE.ADVANCED && !allowsAdvanced) {
      return
    }

    // 2. 仅保留必填字段条件，切换模式并清空已选视图与非必填条件
    const retained = requiredOnlyFilter(currentDraftFilter(), fields.value)

    mode.value = next
    activeView.value = undefined
    appliedFilter.value = mergeRequiredFilter(retained, fields.value)
    basicFilterDraft.value = next === FILTER_VIEW_TYPE.BASIC
      ? cloneFilterPayload(appliedFilter.value)
      : undefined
    replaceFilterDraft(appliedFilter.value)

    // 3. 清理校验提示、恢复基础栏默认字段并重置分页
    clearFilterErrorFeedback()
    hideValidation()
    visibleFieldKeys.value = next === FILTER_VIEW_TYPE.BASIC
      ? lifecycle.defaultVisibleFieldKeys()
      : []
    preventDefaultViewRestore()
    options.resetPagination()
  }

  /**
   * 把高级筛选草稿应用到列表；空根分组表示用户要清掉全部条件，不当成校验错误
   *
   * @returns 校验通过，或空条件已清空时为 true
   */
  function applyAdvancedFilter() {
    // 1. 空根分组表示清空全部非必填条件，直接应用并重置分页
    if (draft.value.children.length === 0) {
      appliedFilter.value = mergeRequiredFilter(undefined, fields.value, appliedFilter.value)
      basicFilterDraft.value = undefined
      preventDefaultViewRestore()
      options.resetPagination()
      clearFilterErrorFeedback()
      hideValidation()
      return true
    }

    // 2. 存在客户端校验错误时高亮首个问题节点并中止查询
    const issue = firstValidationIssue.value

    if (issue != null) {
      showIssue(issue)
      return false
    }

    // 3. 序列化草稿并合并必填字段，更新已应用条件与分页状态
    const serialized = serializeDraft(draft.value)

    appliedFilter.value = mergeRequiredFilter(normalizeFilter(serialized), fields.value)
    basicFilterDraft.value = undefined
    preventDefaultViewRestore()
    options.resetPagination()
    clearFilterErrorFeedback()
    hideValidation()
    return true
  }

  /**
   * 重置当前模式的筛选；如果之前是视图带进来的排序，一并清掉；
   * 用户自己点的表头排序留下；重置后不再选中任何视图
   */
  function clearFilter() {
    // 1. 记录当前是否处于已选视图并退出视图选中态
    const clearViewSorting = activeView.value != null

    preventDefaultViewRestore()
    activeView.value = undefined

    // 2. 基础模式恢复字段默认值，高级模式仅保留必填字段条件
    if (mode.value === FILTER_VIEW_TYPE.BASIC) {
      lifecycle.applyFieldDefaults()
    }
    else {
      appliedFilter.value = mergeRequiredFilter(
        requiredOnlyFilter(serializeDraft(draft.value), fields.value),
        fields.value,
      )
      basicFilterDraft.value = undefined
      replaceFilterDraft(appliedFilter.value)
    }

    // 3. 清理视图带入的排序，重置分页与校验反馈
    if (clearViewSorting) {
      lifecycle.replaceSortingFromFilterConfig([])
    }

    options.resetPagination()
    clearFilterErrorFeedback()
    hideValidation()
  }

  /**
   * 保存前如果草稿还没点过查询，先应用一遍
   * 视图只存已应用条件；校验过不去就中止，避免把旧条件写回去
   *
   * @returns 当前已应用条件可以保存时为 true
   */
  function commitDraftBeforeSave(): boolean {
    if (!hasUnappliedDraft.value) {
      return true
    }
    return mode.value === FILTER_VIEW_TYPE.BASIC
      ? basicFilter.applyBasicFilter()
      : applyAdvancedFilter()
  }

  /**
   * 把当前工作副本另存为新视图；有未查询草稿时先应用，应用失败则弹层保持打开
   */
  async function saveAs() {
    if (!commitDraftBeforeSave()) {
      return
    }
    await savedViews.saveAs()
  }

  /**
   * 用当前工作副本覆盖选中视图；没有改动时界面会禁用，这里仍以应用结果为准
   *
   * @returns 覆盖是否成功
   */
  async function overwrite() {
    if (!commitDraftBeforeSave()) {
      return false
    }
    return savedViews.overwriteView()
  }

  /** 字段设置抽屉的状态，打开抽屉后才读取候选字段；保存后刷新本表的运行时字段 */
  const settings = useTableFilterSettings({
    tableKey: options.tableKey,
    onSaved: lifecycle.refreshAfterSettingsSaved,
  })

  lifecycle.initialize()

  return {
    tableKey: options.tableKey,
    fields: computed(() => fields.value),
    sortableFieldKeys,
    mode,
    allowsAdvanced,
    visibleFields,
    addableFields,
    views,
    draft,
    appliedFilter,
    requestFilter,
    queryParams,
    activeView,
    modified,
    hasUnappliedDraft,
    hasFilledConditions,
    ready: initialized,
    canQuery,
    metadataLoading,
    metadataError,
    warning: visibleWarning,
    validationErrors,
    validationFocusKey,
    saveOpen: savedViews.saveOpen,
    saving: savedViews.saving,
    saveName: savedViews.saveName,
    clearValidationFocus,
    setSaveOpen: savedViews.setSaveOpen,
    setSaveName: savedViews.setSaveName,
    switchMode,
    replaceFilter: lifecycle.replaceFilter,
    addVisibleField: basicFilter.addVisibleField,
    removeVisibleField: basicFilter.removeVisibleField,
    addRule,
    addGroup,
    removeNode,
    reorderNodes,
    updateLogic,
    updateRuleField,
    updateRuleOperator,
    updateRuleValue,
    missingValueKeys,
    getBasicFieldValue: basicFilter.getBasicFieldValue,
    hasBasicFieldValue: basicFilter.hasBasicFieldValue,
    getBasicFieldOperator: basicFilter.getBasicFieldOperator,
    updateBasicFieldValue: basicFilter.updateBasicFieldValue,
    basicFillVersion,
    fillBasicCell: basicFilter.fillBasicCell,
    applyBasicFilter: basicFilter.applyBasicFilter,
    applyAdvancedFilter,
    clearFilter,
    applyView: lifecycle.applyView,
    saveAs,
    overwrite,
    removeView: savedViews.removeView,
    setDefaultView: savedViews.setDefaultView,
    retryMetadata: lifecycle.retryMetadata,
    settings,
    handleQueryError,
    getFieldOptions,
  }
}

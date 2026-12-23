import type { FilterGroupDraft } from '@panova/framework/components/data-table'
import type {
  FilterGroup,
  FilterViewType,
  TableFilterFieldResult,
  UserTableViewResult,
} from '@panova/framework/service/api'
import type { SortingState } from '@tanstack/vue-table'
import type { ComputedRef, Ref } from 'vue'
import type { UseTableInitializeReturn } from './utils/initialize-query'
import {
  cloneFilterPayload,
  createDefaultFilter,
  findRootFieldRule,
  invalidFilterReason,
  mergeRequiredFilter,
  normalizeFilter,
  retainRuntimeSorting,
  toSortingState,
} from '@panova/framework/components/data-table'
import { FILTER_VIEW_TYPE, isEnabled } from '@panova/framework/enums'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { isPresent } from '@panova/utils/value'
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { syncBasicDraftAfterSettings } from './useBasicTableFilter'
import { reconcileVisibleFieldKeys } from './utils/metadata-recovery'

/** 加载筛选字段、恢复个人视图和设置默认值所需的参数 */
interface UseTableFilterLifecycleOptions {
  /** 与当前表格共用的统一初始化查询实例 */
  initialization: UseTableInitializeReturn
  /** 当前表格是否支持高级表达式 */
  allowsAdvanced: boolean
  /** 导航带来的初始条件 */
  initialFilter?: FilterGroup
  /** 页面推荐展示的基础筛选字段 */
  initialVisibleFieldKeys?: string[]
  /** 表格服务端排序状态 */
  sorting: Ref<SortingState>
  /** 当前表允许服务端排序的字段键 */
  sortableFieldKeys: ComputedRef<ReadonlySet<string>>
  /** 当前可用个人视图列表 */
  views: ComputedRef<UserTableViewResult[]>
  /** 当前表开放的筛选字段目录 */
  fields: Ref<TableFilterFieldResult[]>
  /** 当前筛选模式 */
  mode: Ref<FilterViewType>
  /** 基础栏当前展示的字段键列表 */
  visibleFieldKeys: Ref<string[]>
  /** 当前选中的个人视图 */
  activeView: Ref<UserTableViewResult | undefined>
  /** 当前已应用到请求的筛选表达式 */
  appliedFilter: Ref<FilterGroup | undefined>
  /** 基础栏编辑中的筛选草稿 */
  basicFilterDraft: Ref<FilterGroup | undefined>
  /** 页面共享提示文案 */
  warning: Ref<string>
  /** 高级筛选草稿引用 */
  draft: Readonly<Ref<FilterGroupDraft>>
  /** 首次初始化完成状态 */
  initialized: Ref<boolean>
  /** 阻止延迟到达的默认视图覆盖当前筛选 */
  preventDefaultViewRestore: () => void
  /** 当前是否已阻止默认视图恢复 */
  defaultViewRestoreBlocked: Ref<boolean>
  /** 重排基础栏，将已填字段排在前面 */
  packFilledVisibleFields: (source: FilterGroup | undefined) => void
  /** 用已应用或新表达式同步高级筛选草稿 */
  replaceFilterDraft: (source?: FilterGroup | FilterGroupDraft) => void
  /** 清除服务端筛选校验报错 */
  clearFilterErrorFeedback: () => void
  /** 展示高级筛选校验高亮 */
  showValidation: () => void
  /** 隐藏高级筛选校验高亮 */
  hideValidation: () => void
  /** 重置分页到第一页 */
  resetPagination: () => void
}

/**
 * 管理表格筛选的元数据拉取、默认视图恢复、字段设置刷新与条件重置
 *
 * @param options 筛选状态、视图仓库与页面联动回调
 * @returns 初始化、视图应用、设置刷新和排序同步方法
 */
export function useTableFilterLifecycle(options: UseTableFilterLifecycleOptions) {
  const { t, te } = useI18n()

  /** 应用视图或字段配置时置为 true，避免排序监听器将程序更新误判为用户点击表头 */
  const {
    state: applyingFilterConfigSorting,
    setTrue: startApplyingFilterConfigSorting,
    setFalse: finishApplyingFilterConfigSorting,
  } = useBoolean()

  /**
   * 将服务端字段目录转换为当前界面可用的运行时配置
   *
   * @param source 服务端返回的表格字段目录
   * @returns 翻译好字段标签的运行时字段列表
   */
  function toRuntimeFields(source: TableFilterFieldResult[]): TableFilterFieldResult[] {
    return source.map(field => ({
      ...field,
      label: isPresent(field.i18nKey) && te(field.i18nKey)
        ? t(field.i18nKey)
        : field.label,
    }))
  }

  /**
   * 基础栏初始字段：页面有推荐项时优先采用，否则用字段配置；固定字段和必备字段始终保留
   * 顺序跟后端返回的 fields 一致
   *
   * @returns 字段标识列表
   */
  function defaultVisibleFieldKeys() {
    const preferred = options.initialVisibleFieldKeys == null
      ? null
      : new Set(options.initialVisibleFieldKeys)

    return options.fields.value
      .filter(field => field.queryRequired || field.basicBarPinned || (preferred == null
        ? field.basicBarVisible
        : preferred.has(field.fieldKey)))
      .map(field => field.fieldKey)
  }

  /**
   * 用视图或字段配置里的排序覆盖表格排序
   * 写入期间将 applyingFilterConfigSorting 设为 true，排序监听器据此忽略这次更新
   *
   * @param sorting 转换后的表格排序状态
   */
  function replaceSortingFromFilterConfig(sorting: ReturnType<typeof toSortingState>) {
    startApplyingFilterConfigSorting()
    options.sorting.value = sorting
    finishApplyingFilterConfigSorting()
  }

  /**
   * 字段清单变化后，移除已不允许排序的列
   * 确有移除时才重置页码，避免无意义刷新
   */
  function removeUnavailableSorting() {
    const current = options.sorting.value

    const retained = retainRuntimeSorting(current, options.sortableFieldKeys.value)

    if (retained !== current) {
      replaceSortingFromFilterConfig(retained)
      options.resetPagination()
    }
  }

  watch(
    options.sorting,
    () => {
      // 用户点击表头排序后也视为已修改条件，较晚返回的元数据不能覆盖当前条件
      if (!applyingFilterConfigSorting.value) {
        options.preventDefaultViewRestore()
      }
    },
    { flush: 'sync' },
  )

  /**
   * 首次进入页面时应用完整默认值；必备字段保留空规则，填写前阻止查询
   */
  function applyFieldDefaults() {
    options.mode.value = FILTER_VIEW_TYPE.BASIC
    options.visibleFieldKeys.value = defaultVisibleFieldKeys()

    const visibleKeys = new Set(options.visibleFieldKeys.value)

    const defaultFields = options.initialVisibleFieldKeys == null
      ? options.fields.value
      : options.fields.value.filter(field => visibleKeys.has(field.fieldKey))

    const defaultFilter = mergeRequiredFilter(createDefaultFilter(defaultFields, t), options.fields.value)

    options.appliedFilter.value = defaultFilter == null
      ? undefined
      : normalizeFilter(defaultFilter)
    options.basicFilterDraft.value = defaultFilter == null
      ? undefined
      : normalizeFilter(defaultFilter)
    options.replaceFilterDraft(options.appliedFilter.value)
    options.packFilledVisibleFields(options.appliedFilter.value)
  }

  /**
   * 外部条件是明确的导航意图，不再恢复或标记为某个个人视图
   *
   * @param filter 需要写入当前模式的筛选表达式
   * @param nextMode 恢复表达式时需要切换到的模式
   */
  function replaceFilter(filter: FilterGroup | undefined, nextMode: FilterViewType = options.mode.value) {
    // 1. 切换模式并退出个人视图，保留查询必备规则，再同步已应用条件与草稿
    options.mode.value = options.allowsAdvanced
      ? nextMode
      : FILTER_VIEW_TYPE.BASIC
    options.activeView.value = undefined
    options.appliedFilter.value = mergeRequiredFilter(filter, options.fields.value, options.appliedFilter.value)
    options.basicFilterDraft.value = options.mode.value === FILTER_VIEW_TYPE.BASIC
      ? cloneFilterPayload(options.appliedFilter.value)
      : undefined
    options.replaceFilterDraft(options.appliedFilter.value)

    // 2. 基础模式先展示已填字段，再补默认字段；高级模式不保留基础栏字段
    if (options.mode.value === FILTER_VIEW_TYPE.BASIC) {
      const filledKeys = options.fields.value
        .filter(field => findRootFieldRule(options.appliedFilter.value, field.fieldKey) != null)
        .map(field => field.fieldKey)

      const defaults = defaultVisibleFieldKeys().filter(fieldKey => !filledKeys.includes(fieldKey))

      options.visibleFieldKeys.value = [
        ...filledKeys,
        ...defaults,
      ]
    }
    else {
      options.visibleFieldKeys.value = []
    }

    // 3. 整理已填字段并重置分页和错误，禁止稍后到达的默认视图覆盖这次条件
    options.packFilledVisibleFields(options.appliedFilter.value)
    options.preventDefaultViewRestore()
    options.resetPagination()
    options.clearFilterErrorFeedback()
    options.hideValidation()
  }

  /**
   * 不兼容视图不能直接查询，将原有规则显示在编辑区供用户修改
   * 仍标记为当前选中视图，改完可以覆盖或另存
   *
   * @param view 与当前字段配置不兼容的视图
   */
  function openViewRepair(view: UserTableViewResult) {
    options.activeView.value = view
    options.replaceFilterDraft(
      mergeRequiredFilter(view.viewConfig?.filter, options.fields.value, options.appliedFilter.value),
    )
    options.showValidation()
  }

  /**
   * 同步恢复视图的模式、字段、条件和排序，避免中间状态触发查询
   * 配置不兼容时由 allowRepair 决定保留当前条件或进入修复编辑
   *
   * @param view 要恢复的个人视图
   * @param allowRepair 从菜单选择视图时为 true；首次恢复默认视图时为 false，不兼容时保留当前筛选条件
   * @returns 是否成功恢复为可查询的条件
   */
  function restoreView(view: UserTableViewResult, allowRepair = false) {
    // 1. 检查视图配置和兼容性；允许修复时将失效规则交给用户编辑
    if (view.viewConfig == null) {
      options.warning.value = t('advancedFilter.viewIncompatible')
      return false
    }
    if (!view.compatible) {
      options.warning.value = t('advancedFilter.viewIncompatible')
      if (allowRepair) {
        openViewRepair(view)
      }
      return false
    }

    const reason = invalidFilterReason(view.viewConfig.filter, options.fields.value, t)

    if (reason != null) {
      options.warning.value = reason
      if (allowRepair) {
        openViewRepair(view)
      }
      return false
    }

    // 2. 当前表格未开启高级筛选时，拒绝恢复高级视图
    if (view.viewType === FILTER_VIEW_TYPE.ADVANCED && !options.allowsAdvanced) {
      options.warning.value = t('advancedFilter.viewIncompatible')
      return false
    }

    // 3. 同步恢复模式、展示字段和筛选草稿，并保留查询必备规则
    options.activeView.value = view
    options.mode.value = view.viewType
    options.visibleFieldKeys.value = view.viewType === FILTER_VIEW_TYPE.BASIC
      ? [
          ...new Set([
            ...(view.viewConfig.visibleFieldKeys ?? defaultVisibleFieldKeys()),
            ...options.fields.value.filter(field => field.queryRequired).map(field => field.fieldKey),
          ]),
        ]
      : []
    options.appliedFilter.value = mergeRequiredFilter(
      normalizeFilter(view.viewConfig.filter),
      options.fields.value,
      options.appliedFilter.value,
    )
    options.basicFilterDraft.value = view.viewType === FILTER_VIEW_TYPE.BASIC
      ? cloneFilterPayload(options.appliedFilter.value)
      : undefined
    options.replaceFilterDraft(options.appliedFilter.value)

    // 4. 只恢复当前仍允许的排序，重置页码并清除旧校验提示
    const restoredSorting = retainRuntimeSorting(
      toSortingState(view.viewConfig.sorting ?? []),
      options.sortableFieldKeys.value,
    )

    replaceSortingFromFilterConfig(restoredSorting)

    options.resetPagination()
    options.clearFilterErrorFeedback()
    options.hideValidation()
    return true
  }

  /**
   * 尝试应用用户的默认视图；视图被标记为不兼容，或当前字段已无法应用其条件时只警告，列表仍按字段默认值查询
   *
   * @returns 默认视图是否已经落到可查询状态
   */
  function restoreDefaultView() {
    const defaultView = options.views.value.find(view => isEnabled(view.defaultFlag))

    if (defaultView == null) {
      return false
    }

    if (!defaultView.compatible || defaultView.viewConfig == null) {
      options.warning.value = t('advancedFilter.defaultViewNotApplied', {
        reason: defaultView.invalidReason || t('advancedFilter.viewIncompatible'),
      })
      return false
    }

    const reason = invalidFilterReason(defaultView.viewConfig.filter, options.fields.value, t)

    if (reason != null) {
      options.warning.value = t('advancedFilter.defaultViewNotApplied', { reason })
      return false
    }

    return restoreView(defaultView)
  }

  /**
   * 用户已经输入的条件优先保留，字段设置变化时只补充新默认值与必填条件
   * @param nextFields 本次加载的可用字段
   */
  function refreshFields(nextFields: TableFilterFieldResult[]) {
    const previousFields = options.fields.value

    const nextVisible = reconcileVisibleFieldKeys({
      previousFields,
      nextFields,
      visibleFieldKeys: options.visibleFieldKeys.value,
    })

    const nextDraft = options.mode.value === FILTER_VIEW_TYPE.BASIC
      ? syncBasicDraftAfterSettings(previousFields, nextFields, options.basicFilterDraft.value)
      : options.basicFilterDraft.value

    options.basicFilterDraft.value = mergeRequiredFilter(nextDraft, nextFields, options.basicFilterDraft.value)
    options.appliedFilter.value = mergeRequiredFilter(options.appliedFilter.value, nextFields, options.basicFilterDraft.value)
    options.fields.value = nextFields
    options.replaceFilterDraft(options.mode.value === FILTER_VIEW_TYPE.ADVANCED
      ? options.draft.value
      : options.basicFilterDraft.value)
    options.visibleFieldKeys.value = nextVisible
    removeUnavailableSorting()
  }

  /** 首次读取成功后才恢复默认视图，保存视图或重试配置不重复覆盖草稿 */
  function initialize() {
    const { initialization } = options

    let lastFields: TableFilterFieldResult[] | undefined

    watch(initialization.scopeKey, () => {
      options.initialized.value = false
      options.defaultViewRestoreBlocked.value = false
      options.fields.value = []
      options.activeView.value = undefined
      options.visibleFieldKeys.value = []
      options.appliedFilter.value = undefined
      options.basicFilterDraft.value = undefined
      options.mode.value = FILTER_VIEW_TYPE.BASIC
      options.warning.value = ''
      options.replaceFilterDraft()
      replaceSortingFromFilterConfig([])
      lastFields = undefined
    }, { flush: 'sync' })

    watch(
      [
        () => initialization.data.value?.filter,
        initialization.isSuccess,
        initialization.fetchStatus,
      ],
      ([filter, success, status]) => {
        if (!success || status !== 'idle' || !filter || lastFields === filter.fields) {
          return
        }
        lastFields = filter.fields

        const nextFields = toRuntimeFields(filter.fields)

        if (options.initialized.value || options.defaultViewRestoreBlocked.value) {
          refreshFields(nextFields)
        }
        else {
          options.fields.value = nextFields
          if (options.initialFilter != null) {
            replaceFilter(options.initialFilter, FILTER_VIEW_TYPE.BASIC)
          }
          else if (!restoreDefaultView()) {
            applyFieldDefaults()
          }
          removeUnavailableSorting()
        }
        options.initialized.value = true
      },
      { immediate: true },
    )
  }

  /** 重试复用正在执行的查询，设置保存后则取消旧读取并请求写入后的配置 */
  async function retryMetadata() {
    await options.initialization.refetch({ cancelRefetch: false })
  }

  /** 保存配置后保留本页筛选草稿，等待新字段列表到达 */
  async function refreshAfterSettingsSaved() {
    await options.initialization.refetch()
  }

  /**
   * 用户从菜单选中一条视图后立刻应用；找不到 id 时忽略
   *
   * @param viewId 个人视图主键
   */
  function applyView(viewId: string) {
    const view = options.views.value.find(item => item.id === viewId)

    if (view != null) {
      options.preventDefaultViewRestore()
      restoreView(view, true)
    }
  }

  return {
    replaceSortingFromFilterConfig,
    defaultVisibleFieldKeys,
    applyFieldDefaults,
    replaceFilter,
    initialize,
    retryMetadata,
    refreshAfterSettingsSaved,
    applyView,
  }
}

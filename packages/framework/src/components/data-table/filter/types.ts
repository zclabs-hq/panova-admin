import type { UseTableInitializeReturn } from '@panova/framework/composables/table-filter'
import type { FilterExpressionLogic } from '@panova/framework/enums'
import type {
  DictOption,
  FilterGroup,
  FilterOperator,
  FilterRule,
  FilterViewType,
  SysDictResult,
  TableFilterFieldCandidateResult,
  TableFilterFieldConfigurationResult,
  TableFilterFieldResult,
  UserTableViewResult,
} from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { SortingState } from '@tanstack/vue-table'
import type { ComputedRef, Ref, ShallowRef } from 'vue'

/** 表格启用的页面筛选档位 */
export type TableFilterCapability = 'custom' | 'basic' | 'advanced'

/** 会打开筛选引擎的档位；custom 不读后端字段注册 */
export type TableFilterEngineCapability = Exclude<TableFilterCapability, 'custom'>

/** DataTable 交给筛选工厂的表格输入，不含业务页面支持的筛选模式 */
export interface TableFilterTableContext {
  /** 当前表格标识 */
  tableKey: string
  /** 当前表格的服务端排序状态 */
  sorting: Ref<SortingState>
  /** 把列表重置到第一页 */
  resetPagination: () => void
  /** 与当前表格共用的统一初始化查询实例 */
  initialization: UseTableInitializeReturn
}

/** 组装筛选上下文需要的完整入参，支持的筛选模式由 useTablePage 补上 */
export interface TableFilterSetupContext extends TableFilterTableContext {
  /**
   * basic 只保留基础栏和配置，不能切到高级
   * advanced 含基础栏，并允许切到表达式筛选
   */
  capability: TableFilterEngineCapability
  /** 关联跳转的初始条件，优先于默认视图 */
  initialFilter?: FilterGroup
  /** 无个人默认视图时，页面推荐展示的基础筛选字段；未传时沿用字段配置 */
  initialVisibleFieldKeys?: string[]
}

/** 带前端稳定键的筛选规则草稿 */
export interface FilterRuleDraft extends FilterRule {
  /** 前端渲染和编辑使用的稳定键 */
  key: string
}

/** 带前端稳定键的筛选分组草稿 */
export interface FilterGroupDraft extends Omit<FilterGroup, 'children'> {
  /** 前端渲染和编辑使用的稳定键 */
  key: string
  /** 分组下的规则或子分组草稿 */
  children: FilterNodeDraft[]
}

/** 可编辑的筛选表达式节点 */
export type FilterNodeDraft = FilterGroupDraft | FilterRuleDraft

/** 筛选草稿中一个可定位的校验错误 */
export interface FilterDraftIssue {
  /** 对应的前端稳定节点键 */
  key: string
  /** 后端表达式中的节点路径 */
  path: string
  /** 展示给用户的错误文案 */
  message: string
  /** 规则未填值时为 enterValue，供编辑器换成调用方的说法；其他错误不带 */
  code?: 'enterValue'
}

/** 当前表格筛选字段设置表单；字段取自候选字段与已有配置，文本输入用空串表示未填写 */
export type TableFilterSettingsForm = Pick<TableFilterFieldResult, 'fieldKey'> & Pick<
  TableFilterFieldConfigurationResult,
  | 'fieldName'
  | 'allowedOperators'
  | 'defaultOperator'
  | 'valueSource'
  | 'filterActive'
  | 'basicBarVisible'
  | 'basicBarPinned'
  | 'queryRequired'
  | 'basicBarWidth'
  | 'basicBarMaxWidth'
  | 'defaultValue'
  | 'displayOrder'
  | 'submitTarget'
  | 'dataScopeFilterable'
> & {
  /** 国际化消息键 */
  i18nKey: string
  /** 字典编码，仅字典来源使用 */
  valueSourceKey: string
}

/** 筛选字段设置抽屉的状态和操作，由筛选工厂创建，设置抽屉直接使用 */
export interface TableFilterSettingsContext {
  /** 设置抽屉是否打开 */
  open: Ref<boolean>
  /** 同步抽屉开关 */
  setOpen: (value: boolean) => void
  /** 打开设置抽屉，打开后才读取候选字段 */
  openSettings: () => void
  /** 字段行内编辑是否展开 */
  formOpen: Ref<boolean>
  /** 同步行内编辑开关，关闭时放弃未保存的草稿 */
  setFormOpen: (value: boolean) => void
  /** 关闭行内编辑并放弃未保存的草稿 */
  hideForm: () => void
  /** 正在编辑的字段表单 */
  form: ShallowRef<TableFilterSettingsForm | undefined>
  /** 正在编辑的已保存字段 ID，新启用时为空 */
  editingId: ComputedRef<string | undefined>
  /** 当前表格的候选字段，标签已按语言翻译 */
  candidates: ComputedRef<TableFilterFieldCandidateResult[]>
  /** 候选字段首次加载中 */
  candidatesLoading: Ref<boolean>
  /** 候选字段加载失败的错误 */
  candidatesError: ComputedRef<Error | null>
  /** 重新读取候选字段 */
  retryCandidates: () => Promise<unknown>
  /** 可作为选项来源的字典 */
  dicts: ComputedRef<SysDictResult[]>
  /** 当前所选字典的选项 */
  dictEntries: ComputedRef<DictOption[]>
  /** 字段配置保存中 */
  saving: Ref<boolean>
  /** 打开指定字段的启用或编辑表单 */
  openFieldForm: (field: TableFilterFieldCandidateResult) => void
  /** 合并更新设置表单 */
  updateForm: (patch: Partial<TableFilterSettingsForm>) => void
  /** 更新允许的操作符，默认操作符不在其中时随之调整 */
  setOperators: (operators: string[]) => void
  /** 保存当前字段配置 */
  submit: () => Promise<void>
  /** 启用或停用字段 */
  toggleEnabled: (field: TableFilterFieldCandidateResult) => Promise<void>
  /** 字段是否正在提交状态切换 */
  isFieldPending: (id: string) => boolean
}

/** 表格筛选组件共享的状态和操作 */
export interface TableFilterContext {
  /** 当前表格标识 */
  tableKey: string
  /** 当前开放的筛选字段 */
  fields: ComputedRef<TableFilterFieldResult[]>
  /** 表头和个人视图共用的可排序字段键 */
  sortableFieldKeys: ComputedRef<ReadonlySet<string>>
  /** 当前筛选模式 */
  mode: Ref<FilterViewType>
  /** 是否允许切到高级筛选；basic 能力下恒为 false */
  allowsAdvanced: boolean
  /** 基础筛选栏当前显示的字段，顺序与保存视图一致 */
  visibleFields: ComputedRef<TableFilterFieldResult[]>
  /** 已开放且尚未显示在基础筛选栏的字段 */
  addableFields: ComputedRef<TableFilterFieldResult[]>
  /** 当前用户保存的视图 */
  views: ComputedRef<UserTableViewResult[]>
  /** 正在编辑的筛选草稿 */
  draft: Ref<FilterGroupDraft>
  /** 当前已应用的筛选表达式 */
  appliedFilter: Ref<FilterGroup | undefined>
  /** 剔除查询参数后、提交给后端的筛选表达式 */
  requestFilter: ComputedRef<FilterGroup | undefined>
  /** 需要写入分页请求体的查询参数 */
  queryParams: ComputedRef<Record<string, unknown>>
  /** 当前选中的个人视图 */
  activeView: Ref<UserTableViewResult | undefined>
  /** 已应用状态或未提交草稿是否偏离当前选中视图 */
  modified: ComputedRef<boolean>
  /** 筛选草稿是否与已应用条件不同 */
  hasUnappliedDraft: ComputedRef<boolean>
  /** 当前模式是否已填写可执行条件 */
  hasFilledConditions: ComputedRef<boolean>
  /** 首次元数据加载是否完成 */
  ready: Readonly<Ref<boolean>>
  /** 必备查询条件均完整，可发起列表请求 */
  canQuery: ComputedRef<boolean>
  /** 筛选字段或个人视图是否正在加载 */
  metadataLoading: ComputedRef<boolean>
  /** 元数据加载错误 */
  metadataError: ComputedRef<unknown>
  /** 需要展示给用户的提示 */
  warning: Ref<string>
  /** 按草稿节点键索引的行级校验错误 */
  validationErrors: ComputedRef<Readonly<Record<string, string>>>
  /** 当前显示的错误里属于未填值的节点键 */
  missingValueKeys: ComputedRef<ReadonlySet<string>>
  /** 应滚动并聚焦的错误节点 */
  validationFocusKey: Ref<string | undefined>
  /** 另存视图弹层是否打开 */
  saveOpen: Ref<boolean>
  /** 个人视图是否正在保存 */
  saving: Ref<boolean>
  /** 待保存的视图名称 */
  saveName: Ref<string>
  /** 清除已完成定位的校验焦点 */
  clearValidationFocus: () => void
  /** 设置另存视图弹层开关状态 */
  setSaveOpen: (open: boolean) => void
  /** 更新待保存的视图名称 */
  setSaveName: (name: string) => void
  /** 切换基础/高级模式；调用方负责在有已填条件时先确认 */
  switchMode: (next: FilterViewType) => void
  /** 应用外部关联条件或另一列表的已提交快照，取消当前保存视图 */
  replaceFilter: (filter: FilterGroup | undefined, mode?: FilterViewType) => void
  /** 把字段加入基础筛选栏 */
  addVisibleField: (fieldKey: string) => void
  /** 从基础筛选栏移除非固定字段 */
  removeVisibleField: (fieldKey: string) => void
  /** 在指定分组内新增规则 */
  addRule: (fieldKey?: string, parentKey?: string) => void
  /** 在指定分组内新增子分组 */
  addGroup: (parentKey?: string) => void
  /** 删除规则或非根分组 */
  removeNode: (key: string) => void
  /** 按拖拽结果重排同一分组的直接子节点 */
  reorderNodes: (parentKey: string, nodes: FilterNodeDraft[]) => void
  /** 更新分组连接方式 */
  updateLogic: (key: string, logic: FilterExpressionLogic) => void
  /** 更新规则字段并重置操作符和值 */
  updateRuleField: (key: string, fieldKey: string) => void
  /** 更新规则操作符 */
  updateRuleOperator: (key: string, operator: FilterOperator) => void
  /** 更新规则值 */
  updateRuleValue: (key: string, value: unknown) => void
  /** 读取基础筛选草稿中的字段值 */
  getBasicFieldValue: (fieldKey: string) => unknown
  /** 基础栏字段是否填了条件，空值规则与写入草稿时一致 */
  hasBasicFieldValue: (fieldKey: string) => boolean
  /** 基础栏当前规则操作符；必备条件可沿用高级模式的操作符 */
  getBasicFieldOperator: (fieldKey: string) => FilterOperator | undefined
  /** 更新基础筛选字段；空值会从草稿中移除 */
  updateBasicFieldValue: (fieldKey: string, value: unknown) => boolean
  /** 单元格填入基础筛选后递增，让基础栏重建本地文本 */
  basicFillVersion: ShallowRef<number>
  /**
   * 将单元格值写入基础筛选草稿，不触发查询
   * 不适用或无法转换时返回 false，写入后校验失败仍返回 true
   */
  fillBasicCell: (fieldKey: string, value: unknown) => boolean
  /** 应用基础筛选草稿并触发列表查询 */
  applyBasicFilter: () => boolean
  /** 应用高级筛选草稿 */
  applyAdvancedFilter: () => boolean
  /** 清空筛选和视图排序 */
  clearFilter: () => void
  /** 应用指定个人视图 */
  applyView: (viewId: string) => void
  /** 另存当前工作副本；尚未查询的草稿会先应用再保存 */
  saveAs: () => Promise<void>
  /** 用当前工作副本覆盖选中视图；尚未查询的草稿会先应用再保存 */
  overwrite: () => Promise<boolean>
  /** 删除当前个人视图 */
  removeView: () => Promise<boolean>
  /** 把当前个人视图设为默认 */
  setDefaultView: () => Promise<boolean>
  /** 重新加载筛选字段和个人视图 */
  retryMetadata: () => Promise<void>
  /** 筛选字段设置抽屉的状态和操作；保存后刷新运行时字段，并同步基础栏展示 */
  settings: TableFilterSettingsContext
  /** 处理列表查询中可定位到筛选节点的业务错误 */
  handleQueryError: (error: unknown) => void
  /** 读取字段的全部下拉选项，基础栏和高级筛选共用 */
  getFieldOptions: (field: TableFilterFieldResult) => SelectOption<string>[]
}

/** 高级筛选面板的可替换用语，用于表格以外的场景，如审批的条件分支；未传的项沿用表格筛选的文案 */
export interface AdvancedFilterTerms {
  /** 根分组标题，默认「筛选条件」 */
  rootTitle?: string
  /** 规则未填值的提示，参数为字段名称，默认「请填写“{label}”的筛选值」 */
  enterValue?: (label: string) => string
}

/** 高级筛选编辑器使用的上下文，授权过滤复用这些状态和操作，不包含个人视图和基础栏 */
export type AdvancedFilterEditorContext = Pick<
  TableFilterContext,
  | 'fields'
  | 'draft'
  | 'validationErrors'
  | 'validationFocusKey'
  | 'clearValidationFocus'
  | 'addRule'
  | 'addGroup'
  | 'removeNode'
  | 'reorderNodes'
  | 'updateLogic'
  | 'updateRuleField'
  | 'updateRuleOperator'
  | 'updateRuleValue'
  | 'getFieldOptions'
> & Partial<Pick<TableFilterContext, 'missingValueKeys'>>

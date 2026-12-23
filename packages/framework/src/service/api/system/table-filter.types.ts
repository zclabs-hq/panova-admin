import type { CommonStatus, FILTER_EXPRESSION_NODE_TYPE, FilterExpressionLogic, FilterOperator, FilterOptionType, FilterSubmitTarget, FilterValueKind, FilterViewType, TableSortDirection } from '@panova/framework/enums'

export type {
  FilterExpressionLogic,
  FilterOperator,
  FilterOptionType,
  FilterSubmitTarget,
  FilterValueKind,
  FilterViewType,
  TableSortDirection,
} from '@panova/framework/enums'

// 前后端共用的筛选与排序协议，TanStack SortingState 仅在表格内部使用

/** 单条筛选规则 */
export interface FilterRule {
  /** 固定的规则节点类型 */
  nodeType: `${FILTER_EXPRESSION_NODE_TYPE.RULE}`
  /** 后端运行时开放清单中的字段标识 */
  fieldKey: string
  /** 当前操作符 */
  operator: FilterOperator
  /** 操作符需要的值 */
  value?: unknown
}

/** 可嵌套的筛选分组 */
export interface FilterGroup {
  /** 固定的分组节点类型 */
  nodeType: `${FILTER_EXPRESSION_NODE_TYPE.GROUP}`
  /** 子节点连接方式 */
  logic: FilterExpressionLogic
  /** 分组下的规则或子分组 */
  children: FilterNode[]
}

/** 筛选表达式节点 */
export type FilterNode = FilterGroup | FilterRule

/** 网络协议与保存视图使用的一条服务端排序 */
export interface TableSortRule {
  /** 服务端字段目录中的字段标识 */
  fieldKey: string
  /** 排序方向 */
  direction: TableSortDirection
}

/** 基础筛选栏在 12 列栅格中的实际占列数，大屏生效 */
export type FilterLayoutSpan = 1 | 2 | 3 | 4

/** 当前表格开放的筛选字段 */
export interface TableFilterFieldResult {
  /** 字段标识 */
  fieldKey: string
  /** 字段显示名称 */
  label: string
  /** 字段名称的多语言键 */
  i18nKey?: string
  /** 字段值编辑类型 */
  valueKind: FilterValueKind
  /** 后端允许的操作符 */
  allowedOperators: FilterOperator[]
  /** 新增规则时使用的默认操作符 */
  defaultOperator: FilterOperator
  /** 是否在基础筛选栏默认展示 */
  basicBarVisible: boolean
  /** 是否不可从基础筛选栏移除 */
  basicBarPinned: boolean
  /** 查询时必须填写，规则始终位于根 AND */
  queryRequired: boolean
  /** 基础筛选默认跨列 */
  basicBarWidth: FilterLayoutSpan
  /** 基础筛选允许的最大跨列，不得小于默认跨列 */
  basicBarMaxWidth: FilterLayoutSpan
  /** 默认筛选值；日期相对范围会在首次应用时解析 */
  defaultValue?: unknown
  /** 是否允许作为服务端排序字段；关系字段始终为 false */
  sortable: boolean
  /** 选项来源类型 */
  valueSource: FilterOptionType
  /** 字典编码；仅 DICT 存在 */
  valueSourceKey?: string
  /** 提交位置；缺省按筛选表达式处理 */
  submitTarget?: FilterSubmitTarget
  /** 查询参数在分页请求体上的属性名 */
  queryProperty?: string
  /** 查询参数控件清空后写入请求体的值 */
  emptyQueryValue?: string
  /** 字段自带的选项值，名称由使用方按协议值翻译；仅 FIXED 存在 */
  options?: string[]
}

/** 可持久化的表格视图快照 */
export interface TableViewConfig {
  /** 基础筛选显示字段及顺序；高级视图为空 */
  visibleFieldKeys?: string[]
  /** 已应用的筛选表达式 */
  filter: FilterGroup
  /** 已应用的服务端排序 */
  sorting: TableSortRule[]
}

/** 当前用户保存的表格视图 */
export interface UserTableViewResult {
  /** 视图 ID */
  id: string
  /** 视图名称 */
  name: string
  /** 视图所属筛选模式 */
  viewType: FilterViewType
  /** 筛选与排序快照 */
  viewConfig?: TableViewConfig
  /** 是否为默认视图：1-默认 */
  defaultFlag: number
  /** 视图显示顺序 */
  sort: number
  /** 乐观锁版本 */
  version: number
  /** 最后更新时间 */
  updatedAt?: string
  /** 是否还能套上当前开放的字段 */
  compatible: boolean
  /** 这条视图对不上当前字段时的原因 */
  invalidReason?: string
}

/** 筛选字段和个人视图 */
export interface TableFilterInitializationResult {
  /** 当前开放的筛选字段 */
  fields: TableFilterFieldResult[]
  /** 当前用户在当前工作区保存的视图 */
  views: UserTableViewResult[]
}

/** 新建个人表格视图参数 */
export type UserTableViewCreateParams = Pick<UserTableViewResult, 'name' | 'viewType'> & Partial<Pick<UserTableViewResult, 'sort'>> & {
  /** 视图所属表格标识 */
  tableKey: string
  /** 筛选与排序快照 */
  viewConfig: TableViewConfig
  /** 是否设为默认视图 */
  defaultFlag?: CommonStatus
}

/** 更新个人表格视图参数 */
export type UserTableViewUpdateParams = Pick<UserTableViewResult, 'name' | 'viewType' | 'version'> & Partial<Pick<UserTableViewResult, 'sort'>> & {
  /** 筛选与排序快照 */
  viewConfig: TableViewConfig
}

/** 候选字段已有的配置 */
export type TableFilterFieldConfigurationResult = Pick<
  TableFilterFieldResult,
  | 'i18nKey'
  | 'allowedOperators'
  | 'defaultOperator'
  | 'basicBarWidth'
  | 'basicBarMaxWidth'
  | 'defaultValue'
  | 'valueSource'
  | 'valueSourceKey'
> & {
  /** 配置记录 ID */
  id: string
  /** 乐观锁版本 */
  version: number
  /** 页面展示名称 */
  fieldName: string
  /** 筛选启停：0-否 1-是 */
  filterActive: CommonStatus
  /** 是否默认展示 */
  basicBarVisible: CommonStatus
  /** 是否固定 */
  basicBarPinned: CommonStatus
  /** 是否为必备查询条件 */
  queryRequired: CommonStatus
  /** 展示顺序 */
  displayOrder: number
  /** 提交位置 */
  submitTarget: FilterSubmitTarget
  /** 是否允许进入数据权限授权表达式 */
  dataScopeFilterable: CommonStatus
  /** 配置是否仍与当前目录一致 */
  valid: boolean
  /** 配置对不上当前代码登记的原因 */
  invalidReason?: string
}

/** 单个页面下可开放的筛选字段 */
export type TableFilterFieldCandidateResult = Pick<
  TableFilterFieldResult,
  | 'fieldKey'
  | 'label'
  | 'i18nKey'
  | 'valueKind'
  | 'allowedOperators'
  | 'defaultOperator'
  | 'valueSourceKey'
  | 'submitTarget'
  | 'queryProperty'
  | 'emptyQueryValue'
> & Partial<Pick<TableFilterFieldResult, 'basicBarVisible' | 'basicBarPinned' | 'queryRequired' | 'basicBarWidth' | 'basicBarMaxWidth'>> & {
  /** 允许配置的选项来源类型 */
  valueSourceTypes: FilterOptionType[]
  /** 候选目录对不上当前代码登记的原因；为空表示可配置 */
  invalidReason?: string
  /** 首次启用时的推荐默认值 */
  recommendedDefaultValue?: unknown
  /** 已有配置；未配置时为空 */
  configuration?: TableFilterFieldConfigurationResult
}

/** 新建筛选字段配置参数；普通字段的选项来源只允许 NONE 或 DICT，QUERY 字段保存时后端会关闭数据权限表达式 */
export type TableFilterFieldCreateParams = Pick<TableFilterFieldConfigurationResult, 'allowedOperators' | 'defaultOperator'> & Partial<Pick<
  TableFilterFieldConfigurationResult,
  | 'fieldName'
  | 'i18nKey'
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
>> & Pick<TableFilterFieldResult, 'fieldKey'> & {
  /** 表格标识 */
  tableKey: string
  /** 字典编码；仅字典来源必填，直接输入时显式传 null 以便后端清空 */
  valueSourceKey?: string | null
}

/** 更新筛选字段配置参数 */
export interface TableFilterFieldUpdateParams extends Omit<TableFilterFieldCreateParams, 'tableKey' | 'fieldKey'> {
  /** 版本号 */
  version: number
}

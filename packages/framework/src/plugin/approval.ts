import type { BusinessAttachmentType } from '@panova/framework/components/business-file'
import type { ConfirmAction } from '@panova/framework/composables/table-page'
import type { FieldValueFormat } from '@panova/framework/composables/useFieldValueFormat'
import type { FetchRequestContext } from '@panova/framework/service/types'
import type { Component, Ref } from 'vue'

/** 业务单据与审批界面共用的操作文案 */
export const APPROVAL_LABELS = Object.freeze({
  submit: 'common.approval.submit',
  resubmit: 'common.approval.resubmit',
  view: 'common.approval.view',
  revoke: 'common.approval.revoke',
})

/** 单据审批声明的基础结构，完整字段由审批定义或工作流插件解释 */
export interface PluginApprovalDeclaration {
  /** 审批事项编码 */
  matter: string
}

/** 审批提交时发起人自选人员与追加抄送人的统一结构 */
export interface ApprovalSubmitSelection {
  /** 自选审批人映射，键为节点 ID */
  assigneeSelected: Record<string, string[]>
  /** 追加抄送人映射，键为节点 ID */
  ccAppend: Record<string, string[]>
}

/** 单据归属范围，发起人自选候选人时据此筛选 */
export interface ApprovalDocumentScope {
  /** 单据所属组织 ID */
  orgId?: string
  /** 单据所属部门 ID */
  deptId?: string
}

/** 单据审批展示字段配置，审批详情与提交审批弹窗共用 */
export interface ApprovalField<TDocument> {
  /** 业务单据字段名 */
  key: keyof TDocument & string
  /** 字段标题的国际化键 */
  label: string
  /** 字典编码，声明后按字典翻译取值 */
  dict?: string
  /** 值的展示格式 */
  format?: FieldValueFormat
  /** 独占一行，适合长文本展示 */
  wide?: boolean
  /** 是否作为提交审批弹窗与详情页的主指标 */
  metric?: boolean
  /** 是否作为提交审批弹窗标题下的副标题 */
  subtitle?: boolean
  /** 是否列在提交审批弹窗摘要区 */
  summary?: boolean
}

/** 提交审批前的单据摘要与审批路径试算结果 */
export interface ApprovalPreparation<TDocument> {
  /** 最新读取到的单据摘要 */
  document: TDocument
  /** 试算得到的审批路径（具体结构由工作流插件解释） */
  preview: unknown
}

/** 单据页面 `approval.ts` 声明的完整审批定义 */
export interface ApprovalDefinition<TDocument = unknown> extends PluginApprovalDeclaration {
  /** 单据名称的国际化键 */
  subject: string
  /** 提取单据展示标题（通常为单据号） */
  title: (document: TDocument) => string
  /** 展示字段配置 */
  fields: ApprovalField<TDocument>[]
  /** 单据附件模块与类型，声明后在审批详情展示附件 */
  attachment?: BusinessAttachmentType
  /** 提交审批所需的权限编码 */
  submitPermission: string
  /** 判断单据当前状态是否允许提交审批 */
  submittable: (document: TDocument) => boolean
  /** 提取单据归属组织与部门 */
  scopeOf: (document: TDocument) => ApprovalDocumentScope
  /** 打开提交审批弹窗前读取最新摘要与试算路径 */
  fetchPreparation: (id: string, context?: FetchRequestContext) => Promise<ApprovalPreparation<TDocument>>
  /** 提交审批；第三个参数为打开弹窗时读取的业务单据，可从中取版本号等字段 */
  submit: (id: string, selection: ApprovalSubmitSelection, document: TDocument) => Promise<string>
}

/**
 * 声明页面的单据审批配置，保留单据泛型推断，不引入工作流插件实现
 *
 * @param definition 单据审批定义
 * @returns 原样返回的单据审批定义
 */
export function defineApproval<TDocument>(definition: ApprovalDefinition<TDocument>): ApprovalDefinition<TDocument> {
  return definition
}

/** 按审批事项编码查找对应审批定义的异步查找函数 */
export type ApprovalDefinitionFinder = (matter: string) => Promise<ApprovalDefinition | undefined>

/** 单据审批抽屉当前展示的单据目标 */
export interface ApprovalSheetTarget {
  /** 单据最近一次审批实例 ID */
  instanceId: string
  /** 单据编号，展示在抽屉标题下 */
  no: string
}

/** 单据审批抽屉的状态与操作集合 */
export interface ApprovalSheetContext {
  /** 抽屉开关状态 */
  open: Readonly<Ref<boolean>>
  /** 当前展示的单据目标 */
  target: Readonly<Ref<Nullable<ApprovalSheetTarget>>>
  /** 打开指定单据的审批抽屉 */
  show: (instanceId: string, no: string) => void
  /** 关闭审批抽屉 */
  close: () => void
}

/** 表格行审批接入配置 */
export interface UseApprovalRowsOptions<TDocument> {
  /** 返回当前列表展示的单据行 */
  rows: () => TDocument[]
  /** 审批提交或撤销后的列表刷新回调 */
  refresh: () => Promise<unknown> | unknown
  /** 控制审批查询与交互是否启用（缺省时默认为启用） */
  enabled?: () => boolean
}

/** 单据页面行审批控制器，由工作流插件在运行时提供实现 */
export interface ApprovalRowsController<TDocument> {
  /** 审批进度抽屉状态 */
  sheet: ApprovalSheetContext
  /** 提交审批弹窗开关 */
  submitOpen: Ref<boolean>
  /** 提交审批加载态 */
  submitting: Readonly<Ref<boolean>>
  /** 待提交的单据摘要 */
  submitDocument: Readonly<Ref<Nullable<TDocument>>>
  /** 试算审批路径结果 */
  submitPreview: Readonly<Ref<unknown>>
  /** 试算路径加载态 */
  submitPreviewLoading: Readonly<Ref<boolean>>
  /** 撤销审批确认状态 */
  revoke: ConfirmAction<TDocument>
  /** 判断单据是否已发起过审批 */
  isSubmitted: (row: TDocument) => boolean
  /** 获取单据最近一次审批实例 ID */
  instanceIdOf: (row: TDocument) => string | undefined
  /** 判断单据当前是否允许提交审批 */
  canSubmit: (row: TDocument) => boolean
  /** 判断单据当前是否允许撤销审批 */
  canRevoke: (row: TDocument) => boolean
  /** 打开提交审批弹窗 */
  openSubmit: (row: TDocument) => void
  /** 执行审批提交 */
  submit: (selection: ApprovalSubmitSelection) => Promise<void>
  /** 打开审批进度抽屉 */
  showApproval: (row: TDocument) => void
  /** 刷新关联业务单据行 */
  refreshRows: () => Promise<void>
}

/** 工作流插件向其他业务页面暴露的审批交互能力 */
export interface ApprovalCapability {
  /** 为单据列表页创建审批状态、弹窗、撤销与抽屉控制逻辑 */
  useApprovalRows: <TDocument extends { id: string }>(
    definition: ApprovalDefinition<TDocument>,
    options: UseApprovalRowsOptions<TDocument>,
  ) => ApprovalRowsController<TDocument>
  /** 提交审批弹窗组件 */
  SubmitDialog: Component
  /** 单据审批进度抽屉组件 */
  Sheet: Component
  /** 状态列旁的审批进度悬浮卡组件 */
  Peek: Component
}

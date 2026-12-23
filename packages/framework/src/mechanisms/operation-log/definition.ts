import type { FieldValueFormat } from '@panova/framework/composables/useFieldValueFormat'
import type { OperationHistoryParams, OperationHistoryResult, OperationRequestResult } from '@panova/framework/service/api'
import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import { fetchOperationHistory, fetchOperationRequest } from '@panova/framework/service/api'

// 单据操作日志的声明模型：页面在 operation-log.ts 里声明的内容及其类型

/** 只存 ID 的字段按当前名称显示；取当前用户所属的组织和部门，找不到时显示 ID */
export type OperationLogLookup = 'org' | 'dept'

/** 一个字段的展示声明，名称、字典和格式由前端决定，不使用数据库列注释 */
export interface OperationLogField {
  /** 字段名称的 i18n key */
  label: string
  /** 选项值的字典编码，取值经字典翻译 */
  dict?: string
  /** 值的展示格式，数字类会显示差额 */
  format?: FieldValueFormat
  /** 只存 ID 的字段，显示当前名称 */
  lookup?: OperationLogLookup
}

/** 补齐后的操作日志声明，供路由、悬浮卡和快速抽屉共用 */
export interface OperationLogDefinition<TDetail = unknown> {
  /** 分页读取单据的操作记录 */
  fetch: (id: string, query: OperationHistoryParams, context?: FetchRequestContext) => Promise<PageResult<OperationHistoryResult>>
  /** 读取触发某条操作的接口请求；没有接口请求时返回 null */
  fetchRequest: (id: string, operationId: string) => Promise<Nullable<OperationRequestResult>>
  /** 完整日志页按 ID 读取单据详情，用于页签标题 */
  fetchDetail: (id: string) => Promise<TDetail>
  /** 页签和抽屉标题中的单据名，通常为单据号 */
  title: (detail: TDetail) => string
  /** 单据名称的文案 key，用于完整日志页的副标题 */
  subject: string
  /** 字段展示声明，键为后端返回的驼峰属性名；未声明的字段显示属性名 */
  fields: Record<string, OperationLogField>
}

/**
 * 页面目录下 `operation-log.ts` 的声明：标题和字段展示
 * 读取接口默认用各单据共用的操作记录接口，由后端按单据 ID 判断能否读取；只有演示页这类本地数据才需要替换
 */
export type OperationLogDeclaration<TDetail = unknown> = PartialBy<OperationLogDefinition<TDetail>, 'fetch' | 'fetchRequest'>

/** 抽屉、悬浮卡和接口请求只用到的声明部分，与详情类型无关 */
export type OperationLogQueries = Pick<OperationLogDefinition, 'fetch' | 'fetchRequest' | 'fields'>

/**
 * 声明页面的操作日志：推断详情类型，没声明的读取接口补成共用接口
 *
 * @param declaration 操作日志声明
 * @returns 补齐读取接口的声明
 */
export function defineOperationLog<TDetail>(declaration: OperationLogDeclaration<TDetail>): OperationLogDefinition<TDetail> {
  return {
    fetch: fetchOperationHistory,
    fetchRequest: fetchOperationRequest,
    ...declaration,
  }
}

import type { FetchRequestContext, IdVersionParams, PageResult } from '@panova/framework/service/types'
import type {
  CodeDateFormatResult,
  CodeIssuedPageParams,
  CodeIssuedResult,
  CodeRuleCreateParams,
  CodeRulePreviewParams,
  CodeRulePreviewResult,
  CodeRuleResult,
  CodeRuleUpdateParams,
  CodeSequenceResult,
  CodeSequenceSetParams,
  CodeTenantRuleCreateParams,
  CodeTenantRuleUpdateParams,
  CodeVariableResult,
} from './code-rule.types'
import { http } from '@panova/framework/service/request'

// 编码规则的后端接口，平台与租户工作区共用路径，租户 ID 仅平台代管租户时拼入路径

/**
 * 拼接租户规则路径，平台代管时指定租户 ID
 *
 * @param tenantId 租户 ID
 * @returns 请求路径
 */
function tenantRulePath(tenantId?: string) {
  return tenantId
    ? `/sys/code-rule/tenant/${tenantId}`
    : '/sys/code-rule/tenant'
}

/**
 * 拼接计数或已发编号路径，平台代管时指定租户 ID
 *
 * @param suffix 接口后缀
 * @param tenantId 租户 ID
 * @returns 请求路径
 */
function workspaceRulePath(suffix: string, tenantId?: string) {
  return tenantId
    ? `/sys/code-rule/tenant/${tenantId}${suffix}`
    : `/sys/code-rule${suffix}`
}

/**
 * 查询平台规则列表，租户新增租户规则时也从这里选择
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 平台规则
 */
export function fetchCodeRuleList(context?: FetchRequestContext) {
  return http.get<CodeRuleResult[]>('/sys/code-rule', undefined, { signal: context?.signal })
}

/**
 * 新建平台规则
 *
 * @param data 规则定义和配置
 * @returns 新规则 ID
 */
export function fetchCodeRuleCreate(data: CodeRuleCreateParams) {
  return http.post<string>('/sys/code-rule', data)
}

/**
 * 整体修改平台规则
 *
 * @param data 规则 ID、定义、配置与版本号
 * @returns 修改结果
 */
export function fetchCodeRuleUpdate(data: CodeRuleUpdateParams) {
  return http.put('/sys/code-rule', data)
}

/**
 * 删除平台规则，租户规则一并删除
 *
 * @param data 平台规则 ID 与版本号
 * @returns 删除结果
 */
export function fetchCodeRuleDelete(data: IdVersionParams) {
  return http.delete('/sys/code-rule', { data })
}

/**
 * 查询租户规则列表
 *
 * @param tenantId 租户 ID，平台代管租户时传入，租户工作区省略
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 租户规则
 */
export function fetchTenantCodeRuleList(tenantId?: string, context?: FetchRequestContext) {
  return http.get<CodeRuleResult[]>(tenantRulePath(tenantId), undefined, { signal: context?.signal })
}

/**
 * 从平台规则新增租户规则
 *
 * @param data 平台规则编码和租户配置
 * @param tenantId 租户 ID，平台代管租户时传入
 * @returns 新规则 ID
 */
export function fetchTenantCodeRuleCreate(data: CodeTenantRuleCreateParams, tenantId?: string) {
  return http.post<string>(tenantRulePath(tenantId), data)
}

/**
 * 修改租户规则配置
 *
 * @param data 新规则配置及租户、平台规则 ID 和版本
 * @param tenantId 租户 ID，平台代管租户时传入
 * @returns 修改结果
 */
export function fetchTenantCodeRuleUpdate(data: CodeTenantRuleUpdateParams, tenantId?: string) {
  return http.put(tenantRulePath(tenantId), data)
}

/**
 * 删除租户规则
 *
 * @param data 租户规则 ID 与版本号
 * @param tenantId 租户 ID，平台代管租户时传入
 * @returns 删除结果
 */
export function fetchTenantCodeRuleDelete(data: IdVersionParams, tenantId?: string) {
  return http.delete(tenantRulePath(tenantId), { data })
}

/**
 * 预览未保存的规则
 *
 * @param data 规则配置，编辑租户规则时不带最大长度和业务变量
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 预览编号、容量和校验结果
 */
export function fetchCodeRulePreview(data: CodeRulePreviewParams, context?: FetchRequestContext) {
  return http.post<CodeRulePreviewResult>('/sys/code-rule/preview', data, { signal: context?.signal })
}

/**
 * 查询日期段可选的格式
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 日期格式
 */
export function fetchCodeDateFormatList(context?: FetchRequestContext) {
  return http.get<CodeDateFormatResult[]>('/sys/code-rule/options/date-formats', undefined, { signal: context?.signal })
}

/**
 * 查询内置变量及其显示名称
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 内置变量
 */
export function fetchCodeVariableList(context?: FetchRequestContext) {
  return http.get<CodeVariableResult[]>('/sys/code-rule/options/variables', undefined, { signal: context?.signal })
}

/**
 * 查询规则的计数行
 *
 * @param ruleCode 规则编码
 * @param tenantId 租户 ID，省略时为当前工作区自己的计数
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 计数行
 */
export function fetchCodeSequenceList(ruleCode: string, tenantId?: string, context?: FetchRequestContext) {
  return http.get<CodeSequenceResult[]>(workspaceRulePath('/sequence', tenantId), { ruleCode }, { signal: context?.signal })
}

/**
 * 批量设置当前流水值
 *
 * @param data 规则编码、计数键和流水值
 * @param tenantId 租户 ID，省略时为当前工作区自己的计数
 * @returns 设置后的计数行
 */
export function fetchCodeSequenceUpdate(data: CodeSequenceSetParams, tenantId?: string) {
  return http.put<CodeSequenceResult[]>(workspaceRulePath('/sequence', tenantId), data)
}

/**
 * 分页查询规则发出的编号，最近发出的在前
 *
 * @param data 规则编码、分页和编号关键字
 * @param tenantId 租户 ID，省略时为当前工作区自己的编号
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 已发编号
 */
export function fetchCodeIssuedPage(data: CodeIssuedPageParams, tenantId?: string, context?: FetchRequestContext) {
  return http.post<PageResult<CodeIssuedResult>>(workspaceRulePath('/issued/page', tenantId), data, {
    signal: context?.signal,
  })
}

/**
 * 多标签页只恢复同一用户、工作区和租户的快照
 * 租户 ID 缺失、结构损坏、失效路由或越权页面均不恢复
 */
import { WORKSPACE_TYPE } from '@panova/framework/enums'
import { isObject } from '@panova/utils/object'
import { getPathname } from '@panova/utils/url'

/** 多标签持久化归属的认证作用域；平台身份的 tenantId 固定为 null */
export interface MultiTabAuthScope {
  userId: string
  contextType: WORKSPACE_TYPE
  tenantId: string | null
}

/** localStorage 中带归属的多标签快照 */
export interface MultiTabPersistedSnapshot<TTab extends MultiTabRouteRef = MultiTabRouteRef> {
  scope: MultiTabAuthScope
  tabs: TTab[]
}

/** 过滤 / 持久化所需的最小标签字段 */
export interface MultiTabRouteRef {
  path: string
  name: string
}

/** 多标签恢复时对已保存标签的处理结论 */
export type MultiTabReconcileDecision<TTab extends MultiTabRouteRef = MultiTabRouteRef> =
  | { action: 'clear' }
  | { action: 'restore', tabs: TTab[] }

/**
 * 判断作用域是否带有可用的租户 ID
 * 平台允许 tenantId 为 null，租户缺少 ID 时拒绝恢复
 * @param scope 多页签持久化所属的用户、身份和租户范围
 */
function hasUsableTenantId(scope: MultiTabAuthScope): boolean {
  if (scope.contextType === WORKSPACE_TYPE.PLATFORM)
    return true

  return typeof scope.tenantId === 'string' && scope.tenantId.length > 0
}

/**
 * 构造当前会话的多标签作用域
 * 平台身份不带租户 ID，租户空串按缺失处理
 * @param input 来自当前认证上下文的身份信息
 * @param input.userId 当前用户 ID
 * @param input.contextType 平台或租户身份类型
 * @param input.tenantId 当前租户 ID，平台身份为空
 */
export function buildMultiTabAuthScope(input: {
  userId: string
  contextType: WORKSPACE_TYPE
  tenantId?: string | null
}): MultiTabAuthScope {
  if (input.contextType === WORKSPACE_TYPE.PLATFORM) {
    return {
      userId: input.userId,
      contextType: WORKSPACE_TYPE.PLATFORM,
      tenantId: null,
    }
  }

  const rawTenantId = input.tenantId

  const tenantId = typeof rawTenantId === 'string' && rawTenantId.length > 0
    ? rawTenantId
    : null

  return {
    userId: input.userId,
    contextType: WORKSPACE_TYPE.TENANT,
    tenantId,
  }
}

/**
 * 比较两个作用域是否可安全视为同一认证身份
 * TENANT 任一侧缺 tenantId 时永远返回 false，即使两侧都是 null
 * @param left 当前页签快照的身份范围
 * @param right 准备恢复的目标身份范围
 */
function isSameMultiTabAuthScope(
  left: MultiTabAuthScope,
  right: MultiTabAuthScope,
): boolean {
  // 不完整租户上下文不得与任何作用域（含另一个同样缺 ID 的租户）判同
  if (!hasUsableTenantId(left) || !hasUsableTenantId(right))
    return false

  return left.userId === right.userId
    && left.contextType === right.contextType
    && left.tenantId === right.tenantId
}

/**
 * 校验持久化身份类型是否属于平台或租户
 * @param value 待验证的页签持久化字段
 */
function isMultiTabContextType(value: unknown): value is WORKSPACE_TYPE {
  return value === WORKSPACE_TYPE.PLATFORM || value === WORKSPACE_TYPE.TENANT
}

/**
 * 校验页签快照的用户、身份类型与租户范围
 * @param value 待验证的持久化身份范围
 */
function isMultiTabAuthScope(value: unknown): value is MultiTabAuthScope {
  if (!isObject(value))
    return false

  return typeof value.userId === 'string'
    && value.userId.length > 0
    && isMultiTabContextType(value.contextType)
    && (value.tenantId === null || typeof value.tenantId === 'string')
}

/**
 * 校验持久化路由引用包含可恢复的地址和名称
 * @param value 待校验的持久化路由引用
 */
function isMultiTabRouteRef(value: unknown): value is MultiTabRouteRef {
  if (!isObject(value))
    return false

  return typeof value.path === 'string' && typeof value.name === 'string'
}

/**
 * 解析 localStorage 原始值，缺 scope 或结构损坏时返回 null
 * @param raw 从浏览器存储读取的未知页签快照
 */
export function parseMultiTabPersistedSnapshot(
  raw: unknown,
): MultiTabPersistedSnapshot | null {
  if (!isObject(raw))
    return null

  if (!isMultiTabAuthScope(raw.scope) || !Array.isArray(raw.tabs))
    return null

  if (!raw.tabs.every(isMultiTabRouteRef))
    return null

  const parsedScope = buildMultiTabAuthScope({
    userId: raw.scope.userId,
    contextType: raw.scope.contextType,
    tenantId: raw.scope.tenantId,
  })

  return {
    scope: parsedScope,
    tabs: raw.tabs,
  }
}

/**
 * 按当前命名空间前缀与已注册路由过滤标签，移除越权或未注册的残留项
 * @param tabs 准备过滤的持久化页签集合
 * @param options 目标命名空间及路由可用性检查能力
 * @param options.pathPrefix 当前身份路由前缀
 * @param options.hasRoute 判断目标路由仍已注册的函数
 */
function filterTabsForCurrentAuth<TTab extends MultiTabRouteRef>(
  tabs: TTab[],
  options: {
    pathPrefix: string
    hasRoute: (name: string) => boolean
  },
): TTab[] {
  const prefix = options.pathPrefix

  return tabs.filter((tab) => {
    const pathname = getPathname(tab.path)

    const inNamespace = pathname === prefix || pathname.startsWith(`${prefix}/`)

    return inNamespace && options.hasRoute(tab.name)
  })
}

/**
 * 决定 initAuth 阶段清空或恢复多标签页
 * 只有完整且一致的作用域可以恢复
 * @param snapshot 已经过结构校验的持久化页签快照
 * @param scope 当前认证身份范围
 * @param options 命名空间与路由可用性检查能力
 * @param options.pathPrefix 当前身份路由前缀
 * @param options.hasRoute 判断目标路由仍可进入的函数
 */
export function decideMultiTabReconcile<TTab extends MultiTabRouteRef>(
  snapshot: MultiTabPersistedSnapshot<TTab> | null,
  scope: MultiTabAuthScope,
  options: {
    pathPrefix: string
    hasRoute: (name: string) => boolean
  },
): MultiTabReconcileDecision<TTab> {
  // 当前会话本身不完整时也不恢复，避免把旧标签挂到错误租户上
  if (!hasUsableTenantId(scope) || !snapshot || !isSameMultiTabAuthScope(snapshot.scope, scope))
    return { action: 'clear' }

  return {
    action: 'restore',
    tabs: filterTabsForCurrentAuth(snapshot.tabs, options),
  }
}

/**
 * 根据协调结果生成最终快照
 * 清空和过滤为空都写入 tabs=[]，用于覆盖结构损坏或归属错误的记录
 * @param scope 准备保存的当前身份范围
 * @param decision 身份校验与页签恢复决策
 */
export function buildMultiTabPersistedSnapshot<TTab extends MultiTabRouteRef>(
  scope: MultiTabAuthScope,
  decision: MultiTabReconcileDecision<TTab>,
): MultiTabPersistedSnapshot<TTab> {
  return {
    scope,
    tabs: decision.action === 'restore'
      ? decision.tabs
      : [],
  }
}

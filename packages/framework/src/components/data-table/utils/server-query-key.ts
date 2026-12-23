import { hashKey } from '@tanstack/vue-query'

// 请求状态段使用固定标识，避免把业务查询键误判为本模块生成的完整键
const SERVER_TABLE_REQUEST_SEGMENT: string = 'server-table-request'

/** 会触发请求但不改变表格身份的状态 */
export interface ServerTableRequestKeyState {
  /** 已应用的搜索条件 */
  searchParams: object
  /** 从零开始的页码 */
  pageIndex: number
  /** 每页条数 */
  pageSize: number
  /** 服务端排序状态 */
  sorting?: unknown
  /** 服务端列筛选状态 */
  columnFilters?: unknown
  /** 已应用的高级筛选表达式 */
  filter?: unknown
  /** 写入分页请求体的查询参数 */
  queryParams?: unknown
}

/**
 * 生成包含表格身份和请求状态的完整查询键
 * @param identityKey 租户与角色等表格身份片段
 * @param requestState 本次会触发请求的表格状态
 */
export function createServerTableQueryKey(
  identityKey: readonly unknown[],
  requestState: ServerTableRequestKeyState,
): readonly unknown[] {
  return [
    ...identityKey,
    {
      ...requestState,
      scope: SERVER_TABLE_REQUEST_SEGMENT,
    },
  ]
}

/**
 * 按 TanStack Query 的规则生成身份签名
 * @param identityKey 需要生成签名的表格身份片段
 */
export function createServerTableIdentitySignature(identityKey: readonly unknown[]) {
  return hashKey(identityKey)
}

/**
 * 检查 queryKey 是否带有本模块生成的请求状态段
 * @param queryKey 待检查的完整查询键
 */
function hasServerTableRequestSegment(queryKey: readonly unknown[]) {
  const segment = queryKey.at(-1)

  return typeof segment === 'object'
    && segment !== null
    && Reflect.get(segment, 'scope') === SERVER_TABLE_REQUEST_SEGMENT
}

/**
 * 只在表格身份未变时复用旧数据，切换角色或租户后立即清空
 * @param currentIdentityKey 当前表格身份片段
 * @param previousQueryKey 上一条查询使用的完整键
 */
export function shouldKeepServerTablePlaceholder(
  currentIdentityKey: readonly unknown[],
  previousQueryKey: readonly unknown[],
) {
  if (!hasServerTableRequestSegment(previousQueryKey)) {
    return false
  }

  const previousIdentityKey = previousQueryKey.slice(0, -1)

  return createServerTableIdentitySignature(currentIdentityKey)
    === createServerTableIdentitySignature(previousIdentityKey)
}

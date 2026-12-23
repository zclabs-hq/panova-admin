/**
 * 把服务器实际接受的 pageSize 并进下拉，避免界面显示一个不在候选里的值
 * @param candidates 页面提供的页大小候选
 * @param actual 服务端实际使用的页大小
 */
export function mergePageSizeOptions(candidates: readonly number[], actual: number): number[] {
  const sizes = [...candidates]

  if (Number.isFinite(actual) && actual > 0 && !sizes.includes(actual)) {
    sizes.push(actual)
    sizes.sort((left, right) => left - right)
  }
  return sizes
}

/** 后端分页的页码、每页条数与总数 */
export interface ServerPaginationState {
  pageIndex: number
  pageSize: number
}

/**
 * 只用当前成功且属于这次查询的响应调整表格分页状态
 * placeholder、失败或非有限 pageSize 都不得回写，避免循环或旧身份覆盖
 * @param requested 发起请求时的分页状态
 * @param response 本次成功响应中的分页字段
 * @param response.pageNo 服务端从一开始的页码
 * @param response.pageSize 服务端实际使用的每页条数
 * @param options 响应是否可用于回写分页的状态
 * @param options.success 当前查询是否成功
 * @param options.placeholder 当前结果是否仅为旧数据占位
 */
export function toConvergedPagination(
  requested: ServerPaginationState,
  response: { pageNo?: unknown, pageSize?: unknown },
  options: { success: boolean, placeholder: boolean },
): ServerPaginationState | null {
  if (!options.success || options.placeholder) {
    return null
  }

  const pageSize = Number(response.pageSize)

  if (!Number.isFinite(pageSize) || pageSize <= 0) {
    return null
  }

  const pageNo = Number(response.pageNo)

  // 后端 pageNo 从 1 开始，减 1 得到表格的 pageIndex；页码无效时沿用请求时的 pageIndex
  const nextPageIndex = Number.isFinite(pageNo) && pageNo >= 1
    ? Math.trunc(pageNo) - 1
    : requested.pageIndex

  const nextPageSize = Math.trunc(pageSize)

  if (nextPageIndex === requested.pageIndex && nextPageSize === requested.pageSize) {
    return null
  }
  return {
    pageIndex: nextPageIndex,
    pageSize: nextPageSize,
  }
}

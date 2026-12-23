/** 概要或敏感查询在抽屉里要区分的展示状态 */
export type LogQueryViewKind =
  | 'idle'
  | 'loading'
  | 'permission-denied'
  | 'failed'
  | 'empty'
  | 'ready'

/** 日志查询视图状态的输入 */
export interface LogQueryViewInput {
  /** 当前记录是否已经发出这类查询 */
  requested: boolean
  /** 请求仍在进行中 */
  fetching: boolean
  /** TanStack Query 是否已成功返回 */
  success: boolean
  /** 是否已有可展示内容 */
  hasData: boolean
  /** 最近一次失败是否为 403 权限边界 */
  permissionDenied: boolean
  /** 是否存在一般失败 */
  failed: boolean
}

/**
 * 根据查询状态决定展示内容，不能只用 !isSuccess 判断是否加载
 * 先区分无权限、已失败和已返回的结果，再判断请求是否仍在进行
 * @param input 当前日志查询条件与查询状态
 */
export function toLogQueryView(input: LogQueryViewInput): LogQueryViewKind {
  if (!input.requested) {
    return 'idle'
  }
  if (input.permissionDenied) {
    return 'permission-denied'
  }
  if (input.failed && !input.fetching) {
    return 'failed'
  }
  if (input.success && input.hasData) {
    return 'ready'
  }
  if (input.success && !input.hasData) {
    return 'empty'
  }
  if (input.fetching) {
    return 'loading'
  }
  return 'idle'
}

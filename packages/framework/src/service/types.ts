import type { CommonStatus } from '@panova/framework/enums'

/** 后端统一响应结构 */
export interface ApiResult<T = unknown> {
  /** 业务状态码 */
  code: number
  /** 响应数据 */
  data: T
  /** 响应消息 */
  message: string
  /** 请求是否成功 */
  success: boolean
}

/** 分页响应结构（和后端 `RPage` 字段一一对应） */
export interface PageResult<T = unknown> {
  /** 当前页码（从 1 开始） */
  pageNo: number
  /** 每页条数 */
  pageSize: number
  /** 总条数 */
  total: number
  /** 总页数 */
  totalPages: number
  /** 当前页数据列表 */
  data: T[]
}

/**
 * 分页控件使用的分页状态，即分页响应去掉数据列表，页码从 1 开始
 * TanStack Table 的 `pageIndex` 从 0 开始，不能直接使用这个类型
 */
export type PageState = Omit<PageResult, 'data'>

/** 分页请求参数 */
export interface PageParams {
  /** 当前页码（从 1 开始） */
  pageNo: number
  /** 每页条数 */
  pageSize: number
}

/**
 * 启停状态的查询值，空字符串表示不按状态筛选
 * 只用于搜索表单和查询参数，后端返回的状态仍使用 `CommonStatus`
 */
export type StatusSearchValue = '' | `${CommonStatus}`

/**
 * 请求调用方可以传入的控制信息
 * 取消信号（signal）触发后，Axios 会终止仍在进行的请求
 */
export interface FetchRequestContext {
  signal?: AbortSignal
}

/** 下载接口返回的原件和后端给的文件名 */
export interface FileBlobResult {
  blob: Blob
  /** 取自 Content-Disposition，缺失时由调用方提供文件名 */
  fileName?: string
}

/** 半开 UTC 时间范围：[开始, 结束) */
export type InstantRange = [string, string]

/** 记录 ID 与版本号，用于带版本校验的批量操作 */
export interface IdVersionParams {
  id: string
  version: number
}

/** 接口返回对象共用的审计字段；业务类型按需继承 */
export interface BaseVO {
  id: string
  createdAt?: string
  createdBy?: string
  createdByName?: string
  updatedAt?: string
  updatedBy?: string
  updatedByName?: string
  version: number
}

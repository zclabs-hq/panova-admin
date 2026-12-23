import type { InstantRange } from '@panova/framework/service/api'
import type { OperationLogQueries } from '../../definition'
import type { OperationLogFilter } from '../../shared/timeline'

/** 每份声明的查询前缀，不同单据的同一 ID 不共用缓存 */
const DEFINITION_KEYS = new WeakMap<OperationLogQueries, number>()

/** 下一份声明使用的编号 */
let nextDefinitionKey = 1

/**
 * 取声明对应的查询编号，首次使用时分配
 *
 * @param queries 页面声明
 * @returns 查询编号
 */
function definitionKeyOf(queries: OperationLogQueries): number {
  let key = DEFINITION_KEYS.get(queries)

  if (key == null) {
    key = nextDefinitionKey++
    DEFINITION_KEYS.set(queries, key)
  }
  return key
}

/** 单据操作日志的查询键 */
export const operationLogKeys = {
  /**
   * 全部操作日志查询的前缀
   *
   * @returns 查询键
   */
  all: () => ['operation-log'],
  /**
   * 完整日志页的单据详情，按页签路径区分
   *
   * @param pathname 不含查询参数的页签路径
   * @returns 查询键
   */
  detail: (pathname: string) => [
    'operation-log',
    'detail',
    pathname,
  ],
  /**
   * 抽屉和完整日志页的时间线
   *
   * @param queries 页面声明
   * @param id 单据 ID
   * @param filter 类型筛选
   * @param range 时间范围
   * @returns 查询键
   */
  timeline: (queries: OperationLogQueries, id: Nullable<string>, filter: OperationLogFilter, range: InstantRange) =>
    [
      'operation-log',
      definitionKeyOf(queries),
      id,
      'timeline',
      filter,
      range,
    ],
  /**
   * 悬浮卡的最近几条
   *
   * @param queries 页面声明
   * @param id 单据 ID
   * @returns 查询键
   */
  recent: (queries: OperationLogQueries, id: string) => [
    'operation-log',
    definitionKeyOf(queries),
    id,
    'recent',
  ],
  /**
   * 某条操作的接口请求
   *
   * @param queries 页面声明
   * @param id 单据 ID
   * @param operationId 操作 ID
   * @returns 查询键
   */
  request: (queries: OperationLogQueries, id: string, operationId: string) =>
    [
      'operation-log',
      definitionKeyOf(queries),
      id,
      'request',
      operationId,
    ],
}

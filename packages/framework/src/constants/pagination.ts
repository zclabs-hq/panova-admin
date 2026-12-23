/** 接口和列表默认使用的页码与每页数量 */
export const DEFAULT_PAGINATION = Object.freeze({
  /** 列表默认从第 1 页开始 */
  PAGE_NO: 1,
  /** 业务表格和侧栏列表的默认每页条数 */
  PAGE_SIZE: 20,
  /** 客户端本地表格和侧栏列表可用的每页条数，允许超过服务端默认上限 */
  PAGE_SIZES: [20, 50, 100, 200, 500],
  /** 服务端列表候选上限，与后端 maxLimit 对齐 */
  SERVER_PAGE_SIZE_MAX: 200,
})

/** 从 PAGE_SIZES 截到服务端上限，不另写一份候选 */
export const SERVER_PAGE_SIZES = DEFAULT_PAGINATION.PAGE_SIZES.filter(
  size => size <= DEFAULT_PAGINATION.SERVER_PAGE_SIZE_MAX,
)

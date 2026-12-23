import 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    icon?: string
    keepAlive?: boolean
    iframeUrl?: string
    namespace?: string
    /** 进入页面需要的按钮权限，用于不走菜单的静态页 */
    permission?: string
    /** 记录页所属的列表页面路由名；由该页面的 `record.ts` 配置生成记录页路由时写入 */
    recordOf?: string
    /** 操作日志页所属的列表页面路由名；由该页面的 `operation-log.ts` 配置生成操作日志页路由时写入 */
    operationLogOf?: string
  }
}

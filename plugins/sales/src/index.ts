import type { OperationLogDefinition } from '@panova/framework/mechanisms/operation-log'
import type { PluginApprovalDeclaration } from '@panova/framework/plugin'
import type { PanovaPlugin, PluginModule } from '@panova/kit'
import type { Component } from 'vue'
import { definePanovaPlugin } from '@panova/kit'
import SalesOrderWidget from './integrations/dashboard/SalesOrderWidget.vue'
import './locales/schema'

/** 销售订单视图页面集合 */
const views = import.meta.glob<PluginModule<Component>>('./views/**/index.vue')

/** 销售订单操作日志声明集合 */
const operationLogs = import.meta.glob<PluginModule<OperationLogDefinition<unknown>>>('./views/**/operation-log.ts')

/** 销售订单审批声明集合 */
const approvals = import.meta.glob<PluginModule<PluginApprovalDeclaration>>('./views/**/approval.ts')

/** 销售订单前端插件 */
export const salesPlugin: PanovaPlugin = definePanovaPlugin({
  id: 'sales',
  name: '销售订单',
  backendPlugins: ['sales'],
  views,
  declarations: {
    operationLog: operationLogs,
    approval: approvals,
  },
  locales: {
    'zh-CN': () => import('./locales/zh-CN'),
    'en-US': () => import('./locales/en-US'),
  },
  slots: [
    {
      slot: 'dashboard:widget',
      key: 'sales.order-overview',
      titleKey: 'page.sales.dashboard.title',
      descriptionKey: 'page.sales.dashboard.desc',
      workspace: 'workspace',
      permission: 'sls:order:page',
      order: 35,
      defaultSpan: 6,
      allowedSpans: [4, 6, 8, 12],
      widget: SalesOrderWidget,
    },
  ],
})

export * from './constants'
export * from './enums'
export * from './service/api'

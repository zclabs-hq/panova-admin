import type { TourDefinition } from '@panova/framework/components/tour'
import type { OperationLogDefinition } from '@panova/framework/mechanisms/operation-log'
import type { RecordDefinition } from '@panova/framework/mechanisms/record'
import type {
  ApprovalCapability,
  DashboardWidgetDefinition,
  NotificationTabDefinition,
  PluginApprovalDeclaration,
  SettingPanelDefinition,
} from '@panova/framework/plugin'
import type { AuthMenuEntry } from '@panova/framework/service/api'
import type { RouteRecordRaw } from 'vue-router'

declare module '@panova/kit' {
  interface PluginHostTypes {
    /** 支持的界面语言 */
    locale: App.AppLocale
    /** 路由配置类型 */
    route: RouteRecordRaw
    /** 前端静态菜单类型 */
    menu: AuthMenuEntry
  }

  interface PluginDeclarationMap {
    /** 按 ID 打开记录页声明（`record.ts`） */
    record: RecordDefinition
    /** 单据操作日志声明（`operation-log.ts`） */
    operationLog: OperationLogDefinition<unknown>
    /** 单据审批声明（`approval.ts`） */
    approval: PluginApprovalDeclaration
  }

  interface PluginStructuredSlotMap {
    /** 通知中心扩展页签 */
    'notification:tab': NotificationTabDefinition
    /** 系统设置扩展面板 */
    'setting:panel': SettingPanelDefinition
    /** 工作台插件卡片 */
    'dashboard:widget': DashboardWidgetDefinition
    /** 导览菜单里的插件导览 */
    'shell:tour': TourDefinition
  }

  interface PluginCapabilityMap {
    /** 工作流插件提供的单据审批交互能力 */
    'plugin:approval': ApprovalCapability
  }
}

export {}

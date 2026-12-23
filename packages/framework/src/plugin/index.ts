import type {
  DashboardWidgetDefinition,
  NotificationTabDefinition,
  SettingPanelDefinition,
} from './types'
import { getStructuredSlotDefinitions, hasPluginSlotPermission } from '@panova/kit'

/** 获取所有可用插件注册并排好序的通知中心扩展页签 */
export function getNotificationTabs(): NotificationTabDefinition[] {
  return getStructuredSlotDefinitions('notification:tab')
}

/** 获取所有可用插件注册并排好序的系统设置扩展面板 */
export function getSettingPanels(): SettingPanelDefinition[] {
  return getStructuredSlotDefinitions('setting:panel')
}

/**
 * 获取当前工作区可用并已通过权限校验的工作台卡片
 * 内部通过 getStructuredSlotDefinitions 过滤未启用插件（宿主内置槽位始终可用），再按工作区与权限码筛选
 *
 * @param workspace 当前工作区标识
 * @returns 已过滤并按 order 排序的工作台卡片定义列表
 */
export function getDashboardWidgets(workspace: 'platform' | 'workspace'): DashboardWidgetDefinition[] {
  return getStructuredSlotDefinitions('dashboard:widget')
    .filter(definition => (
      (definition.workspace === 'both' || definition.workspace === workspace)
      && hasPluginSlotPermission(definition.permission)
    ))
}

export type {
  ApprovalCapability,
  ApprovalDefinition,
  ApprovalDefinitionFinder,
  ApprovalDocumentScope,
  ApprovalField,
  ApprovalPreparation,
  ApprovalRowsController,
  ApprovalSheetContext,
  ApprovalSheetTarget,
  ApprovalSubmitSelection,
  PluginApprovalDeclaration,
  UseApprovalRowsOptions,
} from './approval'
export { APPROVAL_LABELS, defineApproval } from './approval'
export type {
  DashboardWidgetDefinition,
  DashboardWidgetProps,
  DashboardWidgetSpan,
  DashboardWidgetWorkspace,
  NotificationTabController,
  NotificationTabDefinition,
  NotificationTabMountOptions,
  SettingCenterContext,
  SettingPanelDefinition,
} from './types'

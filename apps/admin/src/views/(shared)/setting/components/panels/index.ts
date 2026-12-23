import type { SettingDefinitionType, SettingGroupType } from '@panova/framework/enums'
import type { SettingPanelDefinition } from '@panova/framework/plugin'
import type {
  EffectiveSettingResult,
  ExcelSettingResult,
  FileUploadSettingResult,
  ImpersonationSettingResult,
  IpAllowSettingResult,
  IpBlockSettingResult,
  LoginCaptchaSettingResult,
  LoginIdentitySettingResult,
  LoginLockSettingResult,
  LoginSessionSettingResult,
  MessageSettingResult,
  MonitorAlertSettingResult,
  PasswordSettingResult,
  RecycleBinSettingResult,
  SystemAppearanceSettingResult,
  TableFilterSettingResult,
  UserPreferenceSettingResult,
  VerifyCodeSettingResult,
  WatermarkSettingResult,
} from '@panova/framework/service/api'
import type { Component } from 'vue'
import type { z } from 'zod'
import { SETTING_DEFINITION_TYPE, SETTING_GROUP_TYPE } from '@panova/framework/enums'
import {
  buildFileUploadSettingSchema,
  buildIpAllowSettingSchema,
  buildIpBlockSettingSchema,
  buildLoginIdentitySettingSchema,
  buildLoginLockSettingSchema,
  buildLoginSessionSettingSchema,
  buildMessageSettingSchema,
  buildPasswordSettingSchema,
  buildSystemAppearanceSchema,
} from '../../form/schema'
import ExcelSettingPanel from './ExcelSettingPanel.vue'
import FileUploadSettingPanel from './FileUploadSettingPanel.vue'
import ImpersonationSettingPanel from './ImpersonationSettingPanel.vue'
import IpAllowSettingPanel from './IpAllowSettingPanel.vue'
import IpBlockSettingPanel from './IpBlockSettingPanel.vue'
import LoginCaptchaSettingPanel from './LoginCaptchaSettingPanel.vue'
import LoginIdentitySettingPanel from './LoginIdentitySettingPanel.vue'
import LoginLockSettingPanel from './LoginLockSettingPanel.vue'
import LoginSessionSettingPanel from './LoginSessionSettingPanel.vue'
import MessageSettingPanel from './MessageSettingPanel.vue'
import MonitorAlertSettingPanel from './MonitorAlertSettingPanel.vue'
import PasswordSettingPanel from './PasswordSettingPanel.vue'
import RecycleBinSettingPanel from './RecycleBinSettingPanel.vue'
import SystemAppearancePanel from './SystemAppearancePanel.vue'
import TableFilterSettingPanel from './TableFilterSettingPanel.vue'
import UserPreferencePanel from './UserPreferencePanel.vue'
import VerifyCodeSettingPanel from './VerifyCodeSettingPanel.vue'
import WatermarkPanel from './WatermarkPanel.vue'

/** 定义设置面板配置时保留取值类型，使 value 与该设置组的字段结构一致 */
export interface SettingPanelOptions<TValue> {
  /** 设置组编码 */
  key: SettingDefinitionType
  /** 所属设置分类 */
  category: SettingGroupType
  /** 面板组件 */
  panel: Component
  /** 从设置查询结果中读取该设置组的取值 */
  value: (view: EffectiveSettingResult) => Nullable<TValue> | undefined
  /** 保存前的 Zod 校验规则工厂 */
  schema?: () => z.ZodType
}

/**
 * 将各设置组的类型定义转换为系统设置共用的面板配置
 *
 * @param options 设置组元数据和取值函数
 * @returns 系统设置面板配置
 */
function defineSettingPanel<TValue>(options: SettingPanelOptions<TValue>): SettingPanelDefinition {
  return {
    key: options.key,
    category: options.category,
    panel: options.panel,
    value: options.value,
    schema: options.schema,
  }
}

/** 系统设置组注册表，数组顺序即导航顺序，可见性由后端字段访问策略控制 */
export const SETTING_CATALOG: SettingPanelDefinition[] = [
  defineSettingPanel<SystemAppearanceSettingResult>({
    key: SETTING_DEFINITION_TYPE.SYSTEM_APPEARANCE,
    category: SETTING_GROUP_TYPE.APPEARANCE,
    panel: SystemAppearancePanel,
    value: view => view.systemAppearance,
    schema: buildSystemAppearanceSchema,
  }),
  defineSettingPanel<UserPreferenceSettingResult>({
    key: SETTING_DEFINITION_TYPE.USER_PREFERENCE,
    category: SETTING_GROUP_TYPE.APPEARANCE,
    panel: UserPreferencePanel,
    value: view => view.userPreference,
  }),
  defineSettingPanel<WatermarkSettingResult>({
    key: SETTING_DEFINITION_TYPE.WATERMARK,
    category: SETTING_GROUP_TYPE.APPEARANCE,
    panel: WatermarkPanel,
    value: view => view.watermark,
  }),
  defineSettingPanel<PasswordSettingResult>({
    key: SETTING_DEFINITION_TYPE.PASSWORD_POLICY,
    category: SETTING_GROUP_TYPE.SECURITY,
    panel: PasswordSettingPanel,
    value: view => view.passwordPolicy,
    schema: buildPasswordSettingSchema,
  }),
  defineSettingPanel<LoginIdentitySettingResult>({
    key: SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY,
    category: SETTING_GROUP_TYPE.SECURITY,
    panel: LoginIdentitySettingPanel,
    value: view => view.loginIdentityPolicy,
    schema: buildLoginIdentitySettingSchema,
  }),
  defineSettingPanel<LoginSessionSettingResult>({
    key: SETTING_DEFINITION_TYPE.LOGIN_SESSION_POLICY,
    category: SETTING_GROUP_TYPE.SECURITY,
    panel: LoginSessionSettingPanel,
    value: view => view.loginSessionPolicy,
    schema: buildLoginSessionSettingSchema,
  }),
  defineSettingPanel<LoginLockSettingResult>({
    key: SETTING_DEFINITION_TYPE.LOGIN_LOCK_POLICY,
    category: SETTING_GROUP_TYPE.SECURITY,
    panel: LoginLockSettingPanel,
    value: view => view.loginLockPolicy,
    schema: buildLoginLockSettingSchema,
  }),
  defineSettingPanel<LoginCaptchaSettingResult>({
    key: SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY,
    category: SETTING_GROUP_TYPE.SECURITY,
    panel: LoginCaptchaSettingPanel,
    value: view => view.loginCaptchaPolicy,
  }),
  defineSettingPanel<VerifyCodeSettingResult>({
    key: SETTING_DEFINITION_TYPE.VERIFY_CODE_POLICY,
    category: SETTING_GROUP_TYPE.SECURITY,
    panel: VerifyCodeSettingPanel,
    value: view => view.verifyCodePolicy,
  }),
  defineSettingPanel<IpBlockSettingResult>({
    key: SETTING_DEFINITION_TYPE.IP_BLOCK_POLICY,
    category: SETTING_GROUP_TYPE.SECURITY,
    panel: IpBlockSettingPanel,
    value: view => view.ipBlockPolicy,
    schema: buildIpBlockSettingSchema,
  }),
  defineSettingPanel<IpAllowSettingResult>({
    key: SETTING_DEFINITION_TYPE.IP_ALLOW_POLICY,
    category: SETTING_GROUP_TYPE.SECURITY,
    panel: IpAllowSettingPanel,
    value: view => view.ipAllowPolicy,
    schema: buildIpAllowSettingSchema,
  }),
  defineSettingPanel<ImpersonationSettingResult>({
    key: SETTING_DEFINITION_TYPE.IMPERSONATION_POLICY,
    category: SETTING_GROUP_TYPE.SECURITY,
    panel: ImpersonationSettingPanel,
    value: view => view.impersonationPolicy,
  }),
  defineSettingPanel<TableFilterSettingResult>({
    key: SETTING_DEFINITION_TYPE.TABLE_FILTER_POLICY,
    category: SETTING_GROUP_TYPE.FEATURE,
    panel: TableFilterSettingPanel,
    value: view => view.tableFilterPolicy,
  }),
  defineSettingPanel<ExcelSettingResult>({
    key: SETTING_DEFINITION_TYPE.EXCEL_POLICY,
    category: SETTING_GROUP_TYPE.FEATURE,
    panel: ExcelSettingPanel,
    value: view => view.excelPolicy,
  }),
  defineSettingPanel<FileUploadSettingResult>({
    key: SETTING_DEFINITION_TYPE.FILE_UPLOAD_POLICY,
    category: SETTING_GROUP_TYPE.FEATURE,
    panel: FileUploadSettingPanel,
    value: view => view.fileUploadPolicy,
    schema: buildFileUploadSettingSchema,
  }),
  defineSettingPanel<MessageSettingResult>({
    key: SETTING_DEFINITION_TYPE.MESSAGE_POLICY,
    category: SETTING_GROUP_TYPE.FEATURE,
    panel: MessageSettingPanel,
    value: view => view.messagePolicy,
    schema: buildMessageSettingSchema,
  }),
  defineSettingPanel<MonitorAlertSettingResult>({
    key: SETTING_DEFINITION_TYPE.MONITOR_ALERT_POLICY,
    category: SETTING_GROUP_TYPE.FEATURE,
    panel: MonitorAlertSettingPanel,
    value: view => view.monitorAlertPolicy,
  }),
  defineSettingPanel<RecycleBinSettingResult>({
    key: SETTING_DEFINITION_TYPE.RECYCLE_BIN_POLICY,
    category: SETTING_GROUP_TYPE.FEATURE,
    panel: RecycleBinSettingPanel,
    value: view => view.recycleBinPolicy,
  }),
]

// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改

export * from './common'
export * from './file'
export * from './log'
export * from './message'
export * from './system'

/** 绑定枚举的字典编码 */
export const ENUM_DICT_CODES: Readonly<{
  ANNOUNCEMENT_DISPLAY_MODE: string
  ANNOUNCEMENT_READ_REQUIREMENT: string
  ANNOUNCEMENT_STATUS: string
  ANNOUNCEMENT_TARGET_MEMBER_TYPE: string
  ANNOUNCEMENT_TARGET_TENANT_MODE: string
  CODE_DATE_SOURCE: string
  CODE_OVERFLOW_POLICY: string
  CODE_RESET_CYCLE: string
  CODE_SEGMENT_TYPE: string
  COMMON_STATUS: string
  CUSTOM_FIELD_TYPE: string
  DATA_SCOPE_TYPE: string
  FIELD_PERMISSION_LEVEL: string
  FILE_BUSINESS_SOURCE: string
  FILE_TYPE: string
  FILTER_EXPRESSION_LOGIC: string
  FILTER_OPERATOR: string
  FILTER_OPTION_TYPE: string
  FILTER_SUBMIT_TARGET: string
  FILTER_VIEW_TYPE: string
  IDENTITY_STATUS: string
  IDENTITY_TYPE: string
  IMPERSONATION_STATUS: string
  IP_ALLOW_SCOPE: string
  LOG_API_DIRECTION: string
  LOG_CAPTURE_STATUS: string
  LOG_CHANGE_KIND: string
  LOG_EXCEPTION_TYPE: string
  LOG_LOGIN_ACTION: string
  LOG_RESULT: string
  LOG_SOURCE: string
  LOGIN_DEVICE: string
  LOGIN_SESSION_REVOKE_REASON: string
  LOGIN_SESSION_STATUS: string
  MENU_TYPE: string
  MESSAGE_CATEGORY: string
  MESSAGE_CHANNEL: string
  MESSAGE_DELIVERY_STATUS: string
  MESSAGE_PRIORITY: string
  MESSAGE_SOURCE_TYPE: string
  MESSAGE_STATUS: string
  MESSAGE_VARIABLE_TYPE: string
  OPERATION_TYPE: string
  ORG_TYPE: string
  PLATFORM_ROLE_FILTER: string
  RECEIVER_RANGE: string
  RECEIVER_RULE_MODE: string
  RECEIVER_RULE_TYPE: string
  RECYCLE_BIN_STATUS: string
  ROLE_USER_SOURCE_TYPE: string
  SETTING_FIELD_ACCESS: string
  TABLE_SORT_DIRECTION: string
  TASK_STATUS: string
  TENANT_INVITATION_STATUS: string
  TENANT_MEMBER_JOIN_SOURCE: string
  TENANT_STATUS: string
  USER_GENDER: string
  WORKSPACE_TYPE: string
}> = Object.freeze({
  ANNOUNCEMENT_DISPLAY_MODE: 'announcement_display_mode',
  ANNOUNCEMENT_READ_REQUIREMENT: 'announcement_read_requirement',
  ANNOUNCEMENT_STATUS: 'announcement_status',
  ANNOUNCEMENT_TARGET_MEMBER_TYPE: 'announcement_target_member_type',
  ANNOUNCEMENT_TARGET_TENANT_MODE: 'announcement_target_tenant_mode',
  CODE_DATE_SOURCE: 'code_date_source',
  CODE_OVERFLOW_POLICY: 'code_overflow_policy',
  CODE_RESET_CYCLE: 'code_reset_cycle',
  CODE_SEGMENT_TYPE: 'code_segment_type',
  COMMON_STATUS: 'common_status',
  CUSTOM_FIELD_TYPE: 'custom_field_type',
  DATA_SCOPE_TYPE: 'data_scope_type',
  FIELD_PERMISSION_LEVEL: 'field_permission_level',
  FILE_BUSINESS_SOURCE: 'file_business_source',
  FILE_TYPE: 'file_type',
  FILTER_EXPRESSION_LOGIC: 'filter_expression_logic',
  FILTER_OPERATOR: 'filter_operator',
  FILTER_OPTION_TYPE: 'filter_option_type',
  FILTER_SUBMIT_TARGET: 'filter_submit_target',
  FILTER_VIEW_TYPE: 'filter_view_type',
  IDENTITY_STATUS: 'identity_status',
  IDENTITY_TYPE: 'identity_type',
  IMPERSONATION_STATUS: 'impersonation_status',
  IP_ALLOW_SCOPE: 'ip_allow_scope',
  LOG_API_DIRECTION: 'log_api_direction',
  LOG_CAPTURE_STATUS: 'log_capture_status',
  LOG_CHANGE_KIND: 'log_change_kind',
  LOG_EXCEPTION_TYPE: 'log_exception_type',
  LOG_LOGIN_ACTION: 'log_login_action',
  LOG_RESULT: 'log_result',
  LOG_SOURCE: 'log_source',
  LOGIN_DEVICE: 'login_device',
  LOGIN_SESSION_REVOKE_REASON: 'login_session_revoke_reason',
  LOGIN_SESSION_STATUS: 'login_session_status',
  MENU_TYPE: 'menu_type',
  MESSAGE_CATEGORY: 'message_category',
  MESSAGE_CHANNEL: 'message_channel',
  MESSAGE_DELIVERY_STATUS: 'message_delivery_status',
  MESSAGE_PRIORITY: 'message_priority',
  MESSAGE_SOURCE_TYPE: 'message_source_type',
  MESSAGE_STATUS: 'message_status',
  MESSAGE_VARIABLE_TYPE: 'message_variable_type',
  OPERATION_TYPE: 'operation_type',
  ORG_TYPE: 'org_type',
  PLATFORM_ROLE_FILTER: 'platform_role_filter',
  RECEIVER_RANGE: 'receiver_range',
  RECEIVER_RULE_MODE: 'receiver_rule_mode',
  RECEIVER_RULE_TYPE: 'receiver_rule_type',
  RECYCLE_BIN_STATUS: 'recycle_bin_status',
  ROLE_USER_SOURCE_TYPE: 'role_user_source_type',
  SETTING_FIELD_ACCESS: 'setting_field_access',
  TABLE_SORT_DIRECTION: 'table_sort_direction',
  TASK_STATUS: 'task_status',
  TENANT_INVITATION_STATUS: 'tenant_invitation_status',
  TENANT_MEMBER_JOIN_SOURCE: 'tenant_member_join_source',
  TENANT_STATUS: 'tenant_status',
  USER_GENDER: 'user_gender',
  WORKSPACE_TYPE: 'workspace_type',
})

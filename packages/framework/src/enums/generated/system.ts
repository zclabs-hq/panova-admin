// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改

/** 同后端 AnnouncementDisplayMode，字典 announcement_display_mode */
export enum ANNOUNCEMENT_DISPLAY_MODE {
  BOARD = 'BOARD',
  POPUP = 'POPUP',
  BANNER = 'BANNER',
}

/** ANNOUNCEMENT_DISPLAY_MODE 的取值 */
export type AnnouncementDisplayMode = `${ANNOUNCEMENT_DISPLAY_MODE}`

/** 同后端 AnnouncementReadRequirement，字典 announcement_read_requirement */
export enum ANNOUNCEMENT_READ_REQUIREMENT {
  NONE = 'NONE',
  REQUIRED = 'REQUIRED',
  RECEIPT = 'RECEIPT',
}

/** ANNOUNCEMENT_READ_REQUIREMENT 的取值 */
export type AnnouncementReadRequirement = `${ANNOUNCEMENT_READ_REQUIREMENT}`

/** 同后端 AnnouncementStatus，字典 announcement_status */
export enum ANNOUNCEMENT_STATUS {
  DRAFT = 'DRAFT',
  SCHEDULED = 'SCHEDULED',
  PUBLISHED = 'PUBLISHED',
  EXPIRED = 'EXPIRED',
  WITHDRAWN = 'WITHDRAWN',
}

/** ANNOUNCEMENT_STATUS 的取值 */
export type AnnouncementStatus = `${ANNOUNCEMENT_STATUS}`

/** 同后端 AnnouncementTargetMemberType，字典 announcement_target_member_type */
export enum ANNOUNCEMENT_TARGET_MEMBER_TYPE {
  ALL_MEMBERS = 'ALL_MEMBERS',
  TENANT_ADMINS = 'TENANT_ADMINS',
}

/** ANNOUNCEMENT_TARGET_MEMBER_TYPE 的取值 */
export type AnnouncementTargetMemberType = `${ANNOUNCEMENT_TARGET_MEMBER_TYPE}`

/** 同后端 AnnouncementTargetTenantMode，字典 announcement_target_tenant_mode */
export enum ANNOUNCEMENT_TARGET_TENANT_MODE {
  ALL = 'ALL',
  SPECIFIED = 'SPECIFIED',
}

/** ANNOUNCEMENT_TARGET_TENANT_MODE 的取值 */
export type AnnouncementTargetTenantMode = `${ANNOUNCEMENT_TARGET_TENANT_MODE}`

/** 同后端 CodeDateSource，字典 code_date_source */
export enum CODE_DATE_SOURCE {
  CURRENT_DATE = 'CURRENT_DATE',
  BUSINESS_DATE = 'BUSINESS_DATE',
}

/** CODE_DATE_SOURCE 的取值 */
export type CodeDateSource = `${CODE_DATE_SOURCE}`

/** 同后端 CodeOverflowPolicy，字典 code_overflow_policy */
export enum CODE_OVERFLOW_POLICY {
  EXPAND = 'EXPAND',
  REJECT = 'REJECT',
}

/** CODE_OVERFLOW_POLICY 的取值 */
export type CodeOverflowPolicy = `${CODE_OVERFLOW_POLICY}`

/** 同后端 CodeResetCycle，字典 code_reset_cycle */
export enum CODE_RESET_CYCLE {
  NONE = 'NONE',
  DAY = 'DAY',
  WEEK = 'WEEK',
  MONTH = 'MONTH',
  YEAR = 'YEAR',
}

/** CODE_RESET_CYCLE 的取值 */
export type CodeResetCycle = `${CODE_RESET_CYCLE}`

/** 同后端 CodeSegmentType，字典 code_segment_type */
export enum CODE_SEGMENT_TYPE {
  TEXT = 'TEXT',
  DATE = 'DATE',
  SEQUENCE = 'SEQUENCE',
  VARIABLE = 'VARIABLE',
  MAPPING = 'MAPPING',
}

/** CODE_SEGMENT_TYPE 的取值 */
export type CodeSegmentType = `${CODE_SEGMENT_TYPE}`

/** 同后端 CustomFieldType，字典 custom_field_type */
export enum CUSTOM_FIELD_TYPE {
  TEXT = 'TEXT',
  NUMBER = 'NUMBER',
  DECIMAL = 'DECIMAL',
  DATE = 'DATE',
  BOOLEAN = 'BOOLEAN',
  SELECT = 'SELECT',
  DICT = 'DICT',
}

/** CUSTOM_FIELD_TYPE 的取值 */
export type CustomFieldType = `${CUSTOM_FIELD_TYPE}`

/** 同后端 ExportOutputMode */
export enum EXPORT_OUTPUT_MODE {
  EACH = 'EACH',
  MERGED_PDF = 'MERGED_PDF',
}

/** EXPORT_OUTPUT_MODE 的取值 */
export type ExportOutputMode = `${EXPORT_OUTPUT_MODE}`

/** 同后端 FileBusinessSource，字典 file_business_source */
export enum FILE_BUSINESS_SOURCE {
  SALES_ORDER = 'sales:order',
  SYSTEM_TASK = 'system:task',
  SYSTEM_TEMPLATE = 'system:template',
  SYSTEM_ANNOUNCEMENT = 'system:announcement',
  SYSTEM_MESSAGE_EMAIL_LOGO = 'system:message-email-logo',
  SYSTEM_SIGNATURE = 'system:signature',
}

/** FILE_BUSINESS_SOURCE 的取值 */
export type FileBusinessSource = `${FILE_BUSINESS_SOURCE}`

/** 同后端 FileFormat */
export enum FILE_FORMAT {
  HTML = 'HTML',
  XLSX = 'XLSX',
  DOCX = 'DOCX',
  PDF = 'PDF',
  CSV = 'CSV',
}

/** FILE_FORMAT 的取值 */
export type FileFormat = `${FILE_FORMAT}`

/** 同后端 FileTemplateOrigin */
export enum FILE_TEMPLATE_ORIGIN {
  TENANT = 'TENANT',
  PLATFORM = 'PLATFORM',
}

/** FILE_TEMPLATE_ORIGIN 的取值 */
export type FileTemplateOrigin = `${FILE_TEMPLATE_ORIGIN}`

/** 同后端 FileTemplateType */
export enum FILE_TEMPLATE_TYPE {
  IMPORT = 'IMPORT',
  DOCUMENT = 'DOCUMENT',
  DATASET = 'DATASET',
}

/** FILE_TEMPLATE_TYPE 的取值 */
export type FileTemplateType = `${FILE_TEMPLATE_TYPE}`

/** 同后端 FileType，字典 file_type */
export enum FILE_TYPE {
  IMAGE = 'image',
  DOCUMENT = 'document',
  VIDEO = 'video',
  AUDIO = 'audio',
  ARCHIVE = 'archive',
  OTHER = 'other',
}

/** FILE_TYPE 的取值 */
export type FileType = `${FILE_TYPE}`

/** 同后端 FileUploadMode */
export enum FILE_UPLOAD_MODE {
  SERVER = 'SERVER',
  PRESIGNED_PUT = 'PRESIGNED_PUT',
}

/** FILE_UPLOAD_MODE 的取值 */
export type FileUploadMode = `${FILE_UPLOAD_MODE}`

/** 同后端 IdentityStatus，字典 identity_status */
export enum IDENTITY_STATUS {
  VERIFIED = 'VERIFIED',
  UNVERIFIED = 'UNVERIFIED',
  UNBOUND = 'UNBOUND',
}

/** IDENTITY_STATUS 的取值 */
export type IdentityStatus = `${IDENTITY_STATUS}`

/** 同后端 IdentityType，字典 identity_type */
export enum IDENTITY_TYPE {
  ACCOUNT = 'ACCOUNT',
  PHONE = 'PHONE',
  EMAIL = 'EMAIL',
  WECOM = 'WECOM',
  FEISHU = 'FEISHU',
  DINGTALK = 'DINGTALK',
  WECHAT = 'WECHAT',
}

/** IDENTITY_TYPE 的取值 */
export type IdentityType = `${IDENTITY_TYPE}`

/** 同后端 ImpersonationStatus，字典 impersonation_status */
export enum IMPERSONATION_STATUS {
  ENDED = 0,
  ACTIVE = 1,
  EXPIRED = 2,
  FORCE_REVOKED = 3,
}

/** IMPERSONATION_STATUS 的取值 */
export type ImpersonationStatus = IMPERSONATION_STATUS

/** 同后端 ImportScope */
export enum IMPORT_SCOPE {
  LIST = 'LIST',
  RECORD = 'RECORD',
}

/** IMPORT_SCOPE 的取值 */
export type ImportScope = `${IMPORT_SCOPE}`

/** 同后端 IpAllowScope，字典 ip_allow_scope */
export enum IP_ALLOW_SCOPE {
  LOGIN_ONLY = 'LOGIN_ONLY',
  ALL_REQUESTS = 'ALL_REQUESTS',
}

/** IP_ALLOW_SCOPE 的取值 */
export type IpAllowScope = `${IP_ALLOW_SCOPE}`

/** 同后端 LoginCaptchaType */
export enum LOGIN_CAPTCHA_TYPE {
  SLIDER = 'SLIDER',
  ROTATE = 'ROTATE',
  CONCAT = 'CONCAT',
  WORD_IMAGE_CLICK = 'WORD_IMAGE_CLICK',
}

/** LOGIN_CAPTCHA_TYPE 的取值 */
export type LoginCaptchaType = `${LOGIN_CAPTCHA_TYPE}`

/** 同后端 LoginDevice，字典 login_device */
export enum LOGIN_DEVICE {
  WEB = 'WEB',
  MOBILE_APP = 'MOBILE_APP',
  MINI_PROGRAM = 'MINI_PROGRAM',
  PDA_APP = 'PDA_APP',
}

/** LOGIN_DEVICE 的取值 */
export type LoginDevice = `${LOGIN_DEVICE}`

/** 同后端 LoginSessionRevokeReason，字典 login_session_revoke_reason */
export enum LOGIN_SESSION_REVOKE_REASON {
  LOGOUT = 'LOGOUT',
  KICKED = 'KICKED',
  REUSE_DETECTED = 'REUSE_DETECTED',
  REPLACED = 'REPLACED',
  TENANT_DISABLED = 'TENANT_DISABLED',
  TENANT_MEMBER_REMOVED = 'TENANT_MEMBER_REMOVED',
  TENANT_MEMBER_DISABLED = 'TENANT_MEMBER_DISABLED',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
}

/** LOGIN_SESSION_REVOKE_REASON 的取值 */
export type LoginSessionRevokeReason = `${LOGIN_SESSION_REVOKE_REASON}`

/** 同后端 LoginSessionStatus，字典 login_session_status */
export enum LOGIN_SESSION_STATUS {
  REVOKED = 0,
  ACTIVE = 1,
  EXPIRED = 2,
}

/** LOGIN_SESSION_STATUS 的取值 */
export type LoginSessionStatus = LOGIN_SESSION_STATUS

/** 同后端 MenuType，字典 menu_type */
export enum MENU_TYPE {
  DIRECTORY = 0,
  MENU = 1,
  BUTTON = 2,
}

/** MENU_TYPE 的取值 */
export type MenuType = MENU_TYPE

/** 同后端 MessageCategory，字典 message_category */
export enum MESSAGE_CATEGORY {
  BUSINESS = 'BUSINESS',
  SYSTEM = 'SYSTEM',
  SECURITY = 'SECURITY',
  MARKETING = 'MARKETING',
}

/** MESSAGE_CATEGORY 的取值 */
export type MessageCategory = `${MESSAGE_CATEGORY}`

/** 同后端 MessageDeliveryStatus，字典 message_delivery_status */
export enum MESSAGE_DELIVERY_STATUS {
  PENDING = 'PENDING',
  SENDING = 'SENDING',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
  CANCELED = 'CANCELED',
  SKIPPED = 'SKIPPED',
}

/** MESSAGE_DELIVERY_STATUS 的取值 */
export type MessageDeliveryStatus = `${MESSAGE_DELIVERY_STATUS}`

/** 同后端 MessagePriority，字典 message_priority */
export enum MESSAGE_PRIORITY {
  NORMAL = 'NORMAL',
  IMPORTANT = 'IMPORTANT',
  URGENT = 'URGENT',
}

/** MESSAGE_PRIORITY 的取值 */
export type MessagePriority = `${MESSAGE_PRIORITY}`

/** 同后端 MessageSourceType，字典 message_source_type */
export enum MESSAGE_SOURCE_TYPE {
  BUSINESS = 'BUSINESS',
  MANUAL = 'MANUAL',
  ANNOUNCEMENT = 'ANNOUNCEMENT',
  TEST = 'TEST',
}

/** MESSAGE_SOURCE_TYPE 的取值 */
export type MessageSourceType = `${MESSAGE_SOURCE_TYPE}`

/** 同后端 MessageStatus，字典 message_status */
export enum MESSAGE_STATUS {
  SCHEDULED = 'SCHEDULED',
  PENDING = 'PENDING',
  PREPARING = 'PREPARING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  PARTIAL_FAILED = 'PARTIAL_FAILED',
  FAILED = 'FAILED',
  CANCELED = 'CANCELED',
}

/** MESSAGE_STATUS 的取值 */
export type MessageStatus = `${MESSAGE_STATUS}`

/** 同后端 MessageVariableType，字典 message_variable_type */
export enum MESSAGE_VARIABLE_TYPE {
  STRING = 'STRING',
  NUMBER = 'NUMBER',
  MONEY = 'MONEY',
  DATE = 'DATE',
  DATETIME = 'DATETIME',
  BOOLEAN = 'BOOLEAN',
  ENUM = 'ENUM',
  TABLE = 'TABLE',
}

/** MESSAGE_VARIABLE_TYPE 的取值 */
export type MessageVariableType = `${MESSAGE_VARIABLE_TYPE}`

/** 同后端 OrgType，字典 org_type */
export enum ORG_TYPE {
  GROUP = 1,
  SUBSIDIARY = 2,
  BRANCH = 3,
}

/** ORG_TYPE 的取值 */
export type OrgType = ORG_TYPE

/** 同后端 PlatformRoleFilter，字典 platform_role_filter */
export enum PLATFORM_ROLE_FILTER {
  PLATFORM_USER = 'PLATFORM_USER',
  TENANT_USER = 'TENANT_USER',
}

/** PLATFORM_ROLE_FILTER 的取值 */
export type PlatformRoleFilter = `${PLATFORM_ROLE_FILTER}`

/** 同后端 RecycleBinStatus，字典 recycle_bin_status */
export enum RECYCLE_BIN_STATUS {
  RECYCLABLE = 0,
  RESTORED = 1,
  PURGED = 2,
}

/** RECYCLE_BIN_STATUS 的取值 */
export type RecycleBinStatus = RECYCLE_BIN_STATUS

/** 同后端 RoleCode */
export enum ROLE_CODE {
  COMMON_USER = 'COMMON_USER',
  PLATFORM_ADMIN = 'PLATFORM_ADMIN',
  TENANT_ADMIN = 'TENANT_ADMIN',
}

/** ROLE_CODE 的取值 */
export type RoleCode = `${ROLE_CODE}`

/** 同后端 RoleUserAssignType */
export enum ROLE_USER_ASSIGN_TYPE {
  BIND = 'BIND',
  UNBIND = 'UNBIND',
}

/** ROLE_USER_ASSIGN_TYPE 的取值 */
export type RoleUserAssignType = `${ROLE_USER_ASSIGN_TYPE}`

/** 同后端 RoleUserSourceType，字典 role_user_source_type */
export enum ROLE_USER_SOURCE_TYPE {
  MANUAL = 1,
  POSITION = 2,
}

/** ROLE_USER_SOURCE_TYPE 的取值 */
export type RoleUserSourceType = ROLE_USER_SOURCE_TYPE

/** 同后端 SettingDefinitionType */
export enum SETTING_DEFINITION_TYPE {
  SYSTEM_APPEARANCE = 'system.appearance',
  USER_PREFERENCE = 'system.user_preference',
  WATERMARK = 'system.watermark',
  PASSWORD_POLICY = 'security.password_policy',
  LOGIN_IDENTITY_POLICY = 'security.login_identity_policy',
  LOGIN_SESSION_POLICY = 'security.login_session_policy',
  LOGIN_LOCK_POLICY = 'security.login_lock_policy',
  LOGIN_CAPTCHA_POLICY = 'security.login_captcha_policy',
  VERIFY_CODE_POLICY = 'security.verify_code_policy',
  IP_BLOCK_POLICY = 'security.ip_block_policy',
  IMPERSONATION_POLICY = 'security.impersonation_policy',
  TABLE_FILTER_POLICY = 'system.table_filter',
  EXCEL_POLICY = 'system.excel',
  FILE_UPLOAD_POLICY = 'system.file_upload',
  MESSAGE_POLICY = 'system.message',
  IP_ALLOW_POLICY = 'security.ip_allow_policy',
  MONITOR_ALERT_POLICY = 'system.monitor_alert_policy',
  RECYCLE_BIN_POLICY = 'system.recycle_bin_policy',
}

/** SETTING_DEFINITION_TYPE 的取值 */
export type SettingDefinitionType = `${SETTING_DEFINITION_TYPE}`

/** 同后端 SettingFieldAccess，字典 setting_field_access */
export enum SETTING_FIELD_ACCESS {
  PLATFORM_ONLY = 'PLATFORM_ONLY',
  TENANT_READ_ONLY = 'TENANT_READ_ONLY',
  TENANT_EDITABLE = 'TENANT_EDITABLE',
}

/** SETTING_FIELD_ACCESS 的取值 */
export type SettingFieldAccess = `${SETTING_FIELD_ACCESS}`

/** 同后端 SettingGroupType */
export enum SETTING_GROUP_TYPE {
  APPEARANCE = 'appearance',
  SECURITY = 'security',
  FEATURE = 'feature',
}

/** SETTING_GROUP_TYPE 的取值 */
export type SettingGroupType = `${SETTING_GROUP_TYPE}`

/** 同后端 SettingScope */
export enum SETTING_SCOPE {
  PLATFORM = 0,
  TENANT = 1,
}

/** SETTING_SCOPE 的取值 */
export type SettingScope = SETTING_SCOPE

/** 同后端 TaskStatus，字典 task_status */
export enum TASK_STATUS {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

/** TASK_STATUS 的取值 */
export type TaskStatus = `${TASK_STATUS}`

/** 同后端 TaskTypeSource */
export enum TASK_TYPE_SOURCE {
  SYSTEM_FILE_UPLOAD = 'system:file-upload',
  SYSTEM_FILE_ZIP = 'system:file-zip',
  SYSTEM_EXPORT = 'system:export',
  SYSTEM_EXPORT_DATA = 'system:export-data',
  SYSTEM_IMPORT = 'system:import',
}

/** TASK_TYPE_SOURCE 的取值 */
export type TaskTypeSource = `${TASK_TYPE_SOURCE}`

/** 同后端 TenantInvitationStatus，字典 tenant_invitation_status */
export enum TENANT_INVITATION_STATUS {
  PENDING = 0,
  ACCEPTED = 1,
  REJECTED = 2,
  CANCELED = 3,
  EXPIRED = 4,
}

/** TENANT_INVITATION_STATUS 的取值 */
export type TenantInvitationStatus = TENANT_INVITATION_STATUS

/** 同后端 TenantMemberJoinSource，字典 tenant_member_join_source */
export enum TENANT_MEMBER_JOIN_SOURCE {
  CREATED = 0,
  INVITED = 1,
  PLATFORM = 2,
}

/** TENANT_MEMBER_JOIN_SOURCE 的取值 */
export type TenantMemberJoinSource = TENANT_MEMBER_JOIN_SOURCE

/** 同后端 TenantQuotaType */
export enum TENANT_QUOTA_TYPE {
  MEMBER_COUNT = 'member.count',
  FILE_STORAGE_BYTES = 'file.storage-bytes',
  SMS_MONTHLY = 'message.sms-monthly',
  EMAIL_MONTHLY = 'message.email-monthly',
}

/** TENANT_QUOTA_TYPE 的取值 */
export type TenantQuotaType = `${TENANT_QUOTA_TYPE}`

/** 同后端 TenantStatus，字典 tenant_status */
export enum TENANT_STATUS {
  DISABLED = 0,
  ACTIVE = 1,
  ARCHIVED = 2,
}

/** TENANT_STATUS 的取值 */
export type TenantStatus = TENANT_STATUS

/** 同后端 UserGender，字典 user_gender */
export enum USER_GENDER {
  UNKNOWN = 0,
  MALE = 1,
  FEMALE = 2,
}

/** USER_GENDER 的取值 */
export type UserGender = USER_GENDER

/** 同后端 WatermarkLayout */
export enum WATERMARK_LAYOUT {
  TILE = 'TILE',
  CENTER = 'CENTER',
}

/** WATERMARK_LAYOUT 的取值 */
export type WatermarkLayout = `${WATERMARK_LAYOUT}`

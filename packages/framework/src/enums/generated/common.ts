// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改

/** 同后端 CommonStatus，字典 common_status */
export enum COMMON_STATUS {
  DISABLED = 0,
  ENABLED = 1,
}

/** COMMON_STATUS 的取值 */
export type CommonStatus = COMMON_STATUS

/** 同后端 DataScopeAction */
export enum DATA_SCOPE_ACTION {
  READ = 'READ',
  WRITE = 'WRITE',
}

/** DATA_SCOPE_ACTION 的取值 */
export type DataScopeAction = `${DATA_SCOPE_ACTION}`

/** 同后端 DataScopeType，字典 data_scope_type */
export enum DATA_SCOPE_TYPE {
  NONE = 'NONE',
  ALL = 'ALL',
  ORG = 'ORG',
  ORG_AND_CHILD = 'ORG_AND_CHILD',
  CHILD_ORG = 'CHILD_ORG',
  DEPT = 'DEPT',
  DEPT_AND_CHILD = 'DEPT_AND_CHILD',
  MANAGED_DEPT_AND_CHILD = 'MANAGED_DEPT_AND_CHILD',
  SELF = 'SELF',
  SELF_AND_CHILD_ORG = 'SELF_AND_CHILD_ORG',
  CUSTOM_ORG = 'CUSTOM_ORG',
  CUSTOM_DEPT = 'CUSTOM_DEPT',
  CUSTOM_USER = 'CUSTOM_USER',
  CUSTOM_FILTER = 'CUSTOM_FILTER',
}

/** DATA_SCOPE_TYPE 的取值 */
export type DataScopeType = `${DATA_SCOPE_TYPE}`

/** 同后端 FieldPermissionLevel，字典 field_permission_level */
export enum FIELD_PERMISSION_LEVEL {
  EDITABLE = 'EDITABLE',
  READ_ONLY = 'READ_ONLY',
  HIDDEN = 'HIDDEN',
}

/** FIELD_PERMISSION_LEVEL 的取值 */
export type FieldPermissionLevel = `${FIELD_PERMISSION_LEVEL}`

/** 同后端 FilterDefaultValueMode */
export enum FILTER_DEFAULT_VALUE_MODE {
  RELATIVE_DAYS = 'RELATIVE_DAYS',
}

/** FILTER_DEFAULT_VALUE_MODE 的取值 */
export type FilterDefaultValueMode = `${FILTER_DEFAULT_VALUE_MODE}`

/** 同后端 Logic，字典 filter_expression_logic */
export enum FILTER_EXPRESSION_LOGIC {
  AND = 'AND',
  OR = 'OR',
}

/** FILTER_EXPRESSION_LOGIC 的取值 */
export type FilterExpressionLogic = `${FILTER_EXPRESSION_LOGIC}`

/** 同后端 NodeType */
export enum FILTER_EXPRESSION_NODE_TYPE {
  GROUP = 'GROUP',
  RULE = 'RULE',
}

/** FILTER_EXPRESSION_NODE_TYPE 的取值 */
export type FilterExpressionNodeType = `${FILTER_EXPRESSION_NODE_TYPE}`

/** 同后端 FilterOperator，字典 filter_operator */
export enum FILTER_OPERATOR {
  EQ = 'EQ',
  NE = 'NE',
  CONTAINS = 'CONTAINS',
  NOT_CONTAINS = 'NOT_CONTAINS',
  STARTS_WITH = 'STARTS_WITH',
  ENDS_WITH = 'ENDS_WITH',
  GT = 'GT',
  GTE = 'GTE',
  LT = 'LT',
  LTE = 'LTE',
  BETWEEN = 'BETWEEN',
  NOT_BETWEEN = 'NOT_BETWEEN',
  IN = 'IN',
  NOT_IN = 'NOT_IN',
  IS_EMPTY = 'IS_EMPTY',
  IS_NOT_EMPTY = 'IS_NOT_EMPTY',
  IS_NULL = 'IS_NULL',
  IS_NOT_NULL = 'IS_NOT_NULL',
}

/** FILTER_OPERATOR 的取值 */
export type FilterOperator = `${FILTER_OPERATOR}`

/** 同后端 FilterOptionType，字典 filter_option_type */
export enum FILTER_OPTION_TYPE {
  NONE = 'NONE',
  DICT = 'DICT',
  FIXED = 'FIXED',
}

/** FILTER_OPTION_TYPE 的取值 */
export type FilterOptionType = `${FILTER_OPTION_TYPE}`

/** 同后端 FilterSubmitTarget，字典 filter_submit_target */
export enum FILTER_SUBMIT_TARGET {
  FILTER = 'FILTER',
  QUERY = 'QUERY',
}

/** FILTER_SUBMIT_TARGET 的取值 */
export type FilterSubmitTarget = `${FILTER_SUBMIT_TARGET}`

/** 同后端 FilterValueKind */
export enum FILTER_VALUE_KIND {
  TEXT = 'TEXT',
  NUMBER = 'NUMBER',
  BOOLEAN = 'BOOLEAN',
  DATE = 'DATE',
  DATETIME = 'DATETIME',
  OPTION = 'OPTION',
}

/** FILTER_VALUE_KIND 的取值 */
export type FilterValueKind = `${FILTER_VALUE_KIND}`

/** 同后端 FilterViewType，字典 filter_view_type */
export enum FILTER_VIEW_TYPE {
  BASIC = 'BASIC',
  ADVANCED = 'ADVANCED',
}

/** FILTER_VIEW_TYPE 的取值 */
export type FilterViewType = `${FILTER_VIEW_TYPE}`

/** 同后端 LogCaptureStatus，字典 log_capture_status */
export enum LOG_CAPTURE_STATUS {
  EMPTY = 'EMPTY',
  SKIPPED = 'SKIPPED',
  TRUNCATED = 'TRUNCATED',
  STORED = 'STORED',
  OMITTED = 'OMITTED',
}

/** LOG_CAPTURE_STATUS 的取值 */
export type LogCaptureStatus = `${LOG_CAPTURE_STATUS}`

/** 同后端 LogSource，字典 log_source */
export enum LOG_SOURCE {
  WEB = 'WEB',
  API = 'API',
  JOB = 'JOB',
  SYSTEM = 'SYSTEM',
  DATABASE = 'DATABASE',
}

/** LOG_SOURCE 的取值 */
export type LogSource = `${LOG_SOURCE}`

/** 同后端 MessageChannel，字典 message_channel */
export enum MESSAGE_CHANNEL {
  IN_APP = 'IN_APP',
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  WECOM = 'WECOM',
  FEISHU = 'FEISHU',
  DINGTALK = 'DINGTALK',
}

/** MESSAGE_CHANNEL 的取值 */
export type MessageChannel = `${MESSAGE_CHANNEL}`

/** 同后端 OperationType，字典 operation_type */
export enum OPERATION_TYPE {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  EXECUTE = 'EXECUTE',
  EXPORT = 'EXPORT',
  FILE_UPLOAD = 'FILE_UPLOAD',
  FILE_REMOVE = 'FILE_REMOVE',
}

/** OPERATION_TYPE 的取值 */
export type OperationType = `${OPERATION_TYPE}`

/** 同后端 ReceiverRange，字典 receiver_range */
export enum RECEIVER_RANGE {
  SAME_ORG = 'SAME_ORG',
  SAME_ORG_AND_CHILD = 'SAME_ORG_AND_CHILD',
  SAME_DEPT = 'SAME_DEPT',
  SAME_DEPT_AND_CHILD = 'SAME_DEPT_AND_CHILD',
}

/** RECEIVER_RANGE 的取值 */
export type ReceiverRange = `${RECEIVER_RANGE}`

/** 同后端 ReceiverRuleMode，字典 receiver_rule_mode */
export enum RECEIVER_RULE_MODE {
  INCLUDE = 'INCLUDE',
  EXCLUDE = 'EXCLUDE',
}

/** RECEIVER_RULE_MODE 的取值 */
export type ReceiverRuleMode = `${RECEIVER_RULE_MODE}`

/** 同后端 ReceiverRuleType，字典 receiver_rule_type */
export enum RECEIVER_RULE_TYPE {
  USER = 'USER',
  ROLE = 'ROLE',
  POSITION = 'POSITION',
  DEPT = 'DEPT',
  ORG = 'ORG',
  ALL = 'ALL',
  RELATED = 'RELATED',
  DEPT_LEADER = 'DEPT_LEADER',
  DIRECT_LEADER = 'DIRECT_LEADER',
  CONTACT = 'CONTACT',
  EXTERNAL = 'EXTERNAL',
  CUSTOM = 'CUSTOM',
}

/** RECEIVER_RULE_TYPE 的取值 */
export type ReceiverRuleType = `${RECEIVER_RULE_TYPE}`

/** 同后端 ResultCode */
export enum RESULT_CODE {
  SUCCESS = 20000,
  BAD_REQUEST = 40000,
  PARAM_INVALID = 40001,
  LOGIN_FAILED = 40002,
  CAPTCHA_INVALID = 40003,
  NO_TENANT_ACCESS = 40006,
  CONCURRENT_UPDATE = 40008,
  ACCOUNT_EXISTS_INVITABLE = 40009,
  CAPTCHA_REQUIRED = 40010,
  STEP_UP_REQUIRED = 40011,
  REPEAT_SUBMIT = 40012,
  IMPERSONATION_NOT_ACTIVE = 40013,
  UNAUTHORIZED = 40101,
  SESSION_NOT_FOUND = 40102,
  ACCESS_TOKEN_EXPIRED = 40103,
  ACCESS_TOKEN_INVALID = 40104,
  ACCESS_TOKEN_FORMAT_INVALID = 40105,
  REFRESH_TOKEN_INVALID = 40107,
  ACCOUNT_DISABLED = 40108,
  SESSION_KICKED = 40109,
  SESSION_REPLACED = 40110,
  FORBIDDEN = 40300,
  API_PERMISSION_DENIED = 40301,
  DATA_PERMISSION_DENIED = 40303,
  TENANT_ACCESS_DENIED = 40304,
  DATA_SCOPE_RUNTIME_DENIED = 40321,
  NOT_FOUND = 40400,
  RATE_LIMIT_EXCEEDED = 42900,
  SSE_CONNECTION_LIMIT = 42901,
  INTERNAL_ERROR = 50000,
  JOB_KILL_OUTCOME_UNKNOWN = 50010,
  SERVICE_UNAVAILABLE = 50300,
}

/** RESULT_CODE 的取值 */
export type ResultCode = RESULT_CODE

/** 同后端 Direction，字典 table_sort_direction */
export enum TABLE_SORT_DIRECTION {
  ASC = 'ASC',
  DESC = 'DESC',
}

/** TABLE_SORT_DIRECTION 的取值 */
export type TableSortDirection = `${TABLE_SORT_DIRECTION}`

/** 同后端 WorkspaceType，字典 workspace_type */
export enum WORKSPACE_TYPE {
  PLATFORM = 1,
  TENANT = 2,
  ALL = 3,
}

/** WORKSPACE_TYPE 的取值 */
export type WorkspaceType = WORKSPACE_TYPE

// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改

/** 同后端 JobExecutorAddressMode，字典 job_address_mode */
export enum JOB_ADDRESS_MODE {
  AUTOMATIC = 0,
  MANUAL = 1,
}

/** JOB_ADDRESS_MODE 的取值 */
export type JobAddressMode = JOB_ADDRESS_MODE

/** 同后端 JobBlockStrategy，字典 job_block_strategy */
export enum JOB_BLOCK_STRATEGY {
  SERIAL_EXECUTION = 'SERIAL_EXECUTION',
  DISCARD_LATER = 'DISCARD_LATER',
  COVER_EARLY = 'COVER_EARLY',
}

/** JOB_BLOCK_STRATEGY 的取值 */
export type JobBlockStrategy = `${JOB_BLOCK_STRATEGY}`

/** 同后端 JobGlueType，字典 job_glue_type */
export enum JOB_GLUE_TYPE {
  BEAN = 'BEAN',
  GLUE_GROOVY = 'GLUE_GROOVY',
  GLUE_SHELL = 'GLUE_SHELL',
  GLUE_PYTHON = 'GLUE_PYTHON',
  GLUE_PYTHON2 = 'GLUE_PYTHON2',
  GLUE_NODEJS = 'GLUE_NODEJS',
  GLUE_POWERSHELL = 'GLUE_POWERSHELL',
  GLUE_PHP = 'GLUE_PHP',
}

/** JOB_GLUE_TYPE 的取值 */
export type JobGlueType = `${JOB_GLUE_TYPE}`

/** 同后端 JobLogClearStrategy，字典 job_log_clear_strategy */
export enum JOB_LOG_CLEAR_STRATEGY {
  OLDER_THAN_ONE_MONTH = 1,
  OLDER_THAN_THREE_MONTHS = 2,
  OLDER_THAN_SIX_MONTHS = 3,
  OLDER_THAN_ONE_YEAR = 4,
  KEEP_LATEST_1000 = 5,
  KEEP_LATEST_10000 = 6,
  KEEP_LATEST_30000 = 7,
  KEEP_LATEST_100000 = 8,
  ALL = 9,
}

/** JOB_LOG_CLEAR_STRATEGY 的取值 */
export type JobLogClearStrategy = JOB_LOG_CLEAR_STRATEGY

/** 同后端 JobExecutionStatus，字典 job_log_status */
export enum JOB_LOG_STATUS {
  SUCCESS = 1,
  FAILURE = 2,
  RUNNING = 3,
}

/** JOB_LOG_STATUS 的取值 */
export type JobLogStatus = JOB_LOG_STATUS

/** 同后端 MisfireStrategyEnum，字典 job_misfire_strategy */
export enum JOB_MISFIRE_STRATEGY {
  DO_NOTHING = 'DO_NOTHING',
  FIRE_ONCE_NOW = 'FIRE_ONCE_NOW',
}

/** JOB_MISFIRE_STRATEGY 的取值 */
export type JobMisfireStrategy = `${JOB_MISFIRE_STRATEGY}`

/** 同后端 JobHandleCode */
export enum JOB_RESULT_CODE {
  PENDING = 0,
  SUCCESS = 200,
  FAIL = 500,
  TIMEOUT = 502,
}

/** JOB_RESULT_CODE 的取值 */
export type JobResultCode = JOB_RESULT_CODE

/** 同后端 ExecutorRouteStrategyEnum，字典 job_route_strategy */
export enum JOB_ROUTE_STRATEGY {
  FIRST = 'FIRST',
  LAST = 'LAST',
  ROUND = 'ROUND',
  RANDOM = 'RANDOM',
  CONSISTENT_HASH = 'CONSISTENT_HASH',
  LEAST_FREQUENTLY_USED = 'LEAST_FREQUENTLY_USED',
  LEAST_RECENTLY_USED = 'LEAST_RECENTLY_USED',
  FAILOVER = 'FAILOVER',
  BUSYOVER = 'BUSYOVER',
  SHARDING_BROADCAST = 'SHARDING_BROADCAST',
}

/** JOB_ROUTE_STRATEGY 的取值 */
export type JobRouteStrategy = `${JOB_ROUTE_STRATEGY}`

/** 同后端 ScheduleTypeEnum，字典 job_schedule_type */
export enum JOB_SCHEDULE_TYPE {
  NONE = 'NONE',
  CRON = 'CRON',
  FIX_RATE = 'FIX_RATE',
}

/** JOB_SCHEDULE_TYPE 的取值 */
export type JobScheduleType = `${JOB_SCHEDULE_TYPE}`

/** 同后端 TriggerStatus，字典 job_trigger_status */
export enum JOB_TRIGGER_STATUS {
  UNSPECIFIED = -1,
  STOPPED = 0,
  RUNNING = 1,
}

/** JOB_TRIGGER_STATUS 的取值 */
export type JobTriggerStatus = JOB_TRIGGER_STATUS

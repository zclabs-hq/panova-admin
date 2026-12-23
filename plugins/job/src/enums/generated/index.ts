// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改

export * from './job'

/** 绑定枚举的字典编码 */
export const ENUM_DICT_CODES: Readonly<{
  JOB_ADDRESS_MODE: string
  JOB_BLOCK_STRATEGY: string
  JOB_GLUE_TYPE: string
  JOB_LOG_CLEAR_STRATEGY: string
  JOB_LOG_STATUS: string
  JOB_MISFIRE_STRATEGY: string
  JOB_ROUTE_STRATEGY: string
  JOB_SCHEDULE_TYPE: string
  JOB_TRIGGER_STATUS: string
}> = Object.freeze({
  JOB_ADDRESS_MODE: 'job_address_mode',
  JOB_BLOCK_STRATEGY: 'job_block_strategy',
  JOB_GLUE_TYPE: 'job_glue_type',
  JOB_LOG_CLEAR_STRATEGY: 'job_log_clear_strategy',
  JOB_LOG_STATUS: 'job_log_status',
  JOB_MISFIRE_STRATEGY: 'job_misfire_strategy',
  JOB_ROUTE_STRATEGY: 'job_route_strategy',
  JOB_SCHEDULE_TYPE: 'job_schedule_type',
  JOB_TRIGGER_STATUS: 'job_trigger_status',
})

/** 调度执行结果的三种状态 */
export type JobOutcome = 'running' | 'success' | 'failure'

/** 执行结果在趋势图和占比图中的统一配色，取主题语义色 */
export const OUTCOME_COLORS: Record<JobOutcome, string> = {
  running: 'var(--primary)',
  success: 'var(--success)',
  failure: 'var(--destructive)',
}

/** 执行结果在明细列表中的色点样式，与图表配色一致 */
export const OUTCOME_DOT_CLASSES: Record<JobOutcome, string> = {
  running: 'bg-primary',
  success: 'bg-success',
  failure: 'bg-destructive',
}

/** 关键词搜索的防抖间隔（毫秒），输入停顿后才发请求 */
export const SEARCH_DEBOUNCE_MS = 300

/** 关键词搜索的最长等待（毫秒），持续输入时最迟到这个时间也会请求一次 */
export const SEARCH_DEBOUNCE_MAX_WAIT_MS = 900

/** 一分钟的毫秒数 */
export const MINUTE_MS = 60_000

/** 一小时的毫秒数 */
export const HOUR_MS = 60 * MINUTE_MS

/** 一天的分钟数 */
export const MINUTES_PER_DAY = 1440

/** 一天的毫秒数 */
export const DAY_MS = MINUTES_PER_DAY * MINUTE_MS

/** 文本筛选值的最大字符数，与后端 TableFilterValueParser 的 MAX_TEXT_LENGTH 一致 */
export const FILTER_TEXT_MAX_LENGTH = 500

/** 多值操作符一次最多提交的值个数，与后端 TableFilterLimits.defaults() 的 maxMultiValues 一致 */
export const FILTER_MULTI_VALUE_MAX = 100

/** 筛选分组最多嵌套的层数，根分组算第 1 层，与后端 TableFilterLimits.defaults() 的 maxDepth 一致 */
export const FILTER_GROUP_MAX_DEPTH = 5

/** 一次筛选最多包含的规则数，与后端 TableFilterLimits.defaults() 的 maxRules 一致 */
export const FILTER_RULE_MAX = 50

/** 日期默认值「最近 N 天」允许的最大天数，与后端 TableFilterValueParser 的 MAX_RELATIVE_DAYS 一致 */
export const FILTER_RELATIVE_DAYS_MAX = 3650

/** 窄屏基础筛选栏默认显示的字段数，每个字段独占一行，超出的字段收进「展开」 */
export const FILTER_NARROW_FIELD_LIMIT = 4

/** 表格内筛选输入框的防抖间隔（毫秒） */
export const FILTER_INPUT_DEBOUNCE_MS = 250

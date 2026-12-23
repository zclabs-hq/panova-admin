import type { FilterDraftIssue, FilterGroupDraft } from '@panova/framework/components/data-table'
import type {
  FilterGroup,
  FilterOperator,
  FilterRule,
  FilterViewType,
  TableFilterFieldResult,
} from '@panova/framework/service/api'
import type { Ref } from 'vue'
import {
  basicOperatorForField,
  cloneFilterPayload,
  createEmptyFilter,
  defaultFilterValue,
  findRootFieldRule,
  normalizeFilter,
  operatorNeedsValue,
  operatorUsesMultipleValues,
  operatorUsesRange,
  readFilterRange,
  removeRootFieldRule,
  toBasicCellValue,
  toDraft,
  upsertRootFieldRule,
  validateDraft,
} from '@panova/framework/components/data-table'
import { FILTER_EXPRESSION_NODE_TYPE, FILTER_VIEW_TYPE } from '@panova/framework/enums'
import { isPresent } from '@panova/utils/value'
import { partition } from 'es-toolkit'
import { useI18n } from 'vue-i18n'
import { shouldReplaceBasicValueAfterSettings } from './utils/metadata-recovery'

/** 基础筛选栏操作与状态同步参数 */
interface UseBasicTableFilterOptions {
  /** 当前表开放的筛选字段目录 */
  fields: Readonly<Ref<TableFilterFieldResult[]>>
  /** 当前筛选模式 */
  mode: Readonly<Ref<FilterViewType>>
  /** 基础栏当前展示的字段键列表 */
  visibleFieldKeys: Ref<string[]>
  /** 当前已应用到请求的筛选表达式 */
  appliedFilter: Ref<FilterGroup | undefined>
  /** 基础栏编辑中的筛选草稿 */
  basicFilterDraft: Ref<FilterGroup | undefined>
  /** 基础栏程序写入值的递增版本 */
  basicFillVersion: Ref<number>
  /** 高级筛选草稿引用 */
  draft: Readonly<Ref<FilterGroupDraft>>
  /** 用已应用或新表达式同步高级筛选草稿 */
  replaceFilterDraft: (source?: FilterGroup | FilterGroupDraft) => void
  /** 标记用户已修改条件，阻止延迟到达的默认视图覆盖 */
  preventDefaultViewRestore: () => void
  /** 清除服务端筛选校验报错 */
  clearFilterErrorFeedback: () => void
  /** 隐藏校验高亮 */
  hideValidation: () => void
  /** 展示单条校验定位错误 */
  showIssue: (issue: FilterDraftIssue) => void
  /** 重置分页到第一页 */
  resetPagination: () => void
}

/**
 * 空字符串和 null / undefined 都按未填写处理；数字 0、false 要留下来
 *
 * @param value 待判断是否为空的筛选值
 * @returns 未填写时为 true
 */
function isBlankFilterInput(value: unknown) {
  return !isPresent(value)
}

/**
 * 判断基础筛选值是否为空，无值操作符保留规则，多值或区间全部为空时才移除
 *
 * @param field 用它的默认操作符判断值结构
 * @param value 控件当前值
 * @param operator 需要判断是否接受多个值的筛选操作符
 * @returns true 表示应从草稿移除该字段
 */
function isEmptyBasicValue(
  field: TableFilterFieldResult,
  value: unknown,
  operator: FilterOperator = field.defaultOperator,
) {
  if (!operatorNeedsValue(operator)) {
    return false
  }
  if (isBlankFilterInput(value)) {
    return true
  }
  if (operatorUsesMultipleValues(operator)) {
    return !Array.isArray(value) || value.length === 0
  }
  if (operatorUsesRange(operator)) {
    const range = readFilterRange(value)

    return range == null || (isBlankFilterInput(range.start) && isBlankFilterInput(range.end))
  }
  return false
}

/**
 * 把设置里刚改过的默认值和选项来源写回基础栏草稿
 *
 * @param previousFields 保存前的运行时字段，用来判断用户有没有改过当前值
 * @param nextFields 保存后的运行时字段
 * @param currentDraft 当前基础栏草稿
 * @returns 同步后的草稿
 */
export function syncBasicDraftAfterSettings(
  previousFields: TableFilterFieldResult[],
  nextFields: TableFilterFieldResult[],
  currentDraft: FilterGroup | undefined,
): FilterGroup | undefined {
  const previousByKey = new Map(previousFields.map(field => [field.fieldKey, field]))

  let nextDraft = currentDraft

  for (const field of nextFields) {
    if (!shouldReplaceBasicValueAfterSettings({
      previousField: previousByKey.get(field.fieldKey),
      nextField: field,
      currentValue: findRootFieldRule(nextDraft, field.fieldKey)?.value,
    })) {
      continue
    }

    const nextValue = defaultFilterValue(field)

    if (!isPresent(nextValue) || isEmptyBasicValue(field, nextValue)) {
      nextDraft = field.queryRequired
        ? upsertRootFieldRule(nextDraft, {
            nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
            fieldKey: field.fieldKey,
            operator: field.defaultOperator,
          })
        : removeRootFieldRule(nextDraft, field.fieldKey)
      continue
    }

    nextDraft = upsertRootFieldRule(nextDraft, {
      nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
      fieldKey: field.fieldKey,
      operator: field.defaultOperator,
      ...(operatorNeedsValue(field.defaultOperator)
        ? {
            value: cloneFilterPayload(nextValue),
          }
        : {}),
    })
  }

  return nextDraft
}

/**
 * 管理基础筛选栏的值读写、单字段校验、单元格填充与栏位排布
 *
 * @param options 筛选状态引用、草稿同步入口与分页通知回调
 * @returns 基础筛选栏读写、应用与栏位操作方法
 */
export function useBasicTableFilter(options: UseBasicTableFilterOptions) {
  const { t } = useI18n()

  /**
   * 读基础筛选草稿里某个字段的值；没有这条规则时返回 undefined
   *
   * @param fieldKey 字段标识
   * @returns 字段当前筛选值
   */
  function getBasicFieldValue(fieldKey: string) {
    return findRootFieldRule(options.basicFilterDraft.value, fieldKey)?.value
  }

  /**
   * 基础栏字段是否填了条件，空值规则与写入草稿时一致
   *
   * @param fieldKey 字段标识
   * @returns 草稿里有这个字段的规则且值不为空时为 true；不需要值的操作符只要有规则就算
   */
  function hasBasicFieldValue(fieldKey: string) {
    const field = options.fields.value.find(item => item.fieldKey === fieldKey)

    const rule = findRootFieldRule(options.basicFilterDraft.value, fieldKey)

    if (field == null || rule == null) {
      return false
    }
    return !isEmptyBasicValue(field, rule.value, rule.operator)
  }

  /**
   * 读取基础草稿当前操作符，未填写时由调用方采用字段默认值
   *
   * @param fieldKey 需要读取当前操作符的基础栏字段键
   * @returns 当前使用的操作符
   */
  function getBasicFieldOperator(fieldKey: string) {
    const field = options.fields.value.find(item => item.fieldKey === fieldKey)

    if (field == null) {
      return undefined
    }
    return basicOperatorForField(field, options.basicFilterDraft.value)
  }

  /**
   * 基础栏字段重排：有值的保持相对顺序排在前面，空的按后端配置 sort 回到后面
   *
   * @param source 用来判断字段是否已填的表达式，通常是刚应用的条件
   */
  function packFilledVisibleFields(source: FilterGroup | undefined) {
    const [filledKeys] = partition(
      options.visibleFieldKeys.value,
      fieldKey => findRootFieldRule(source, fieldKey) != null,
    )

    const visibleKeySet = new Set(options.visibleFieldKeys.value)

    const emptyKeys = options.fields.value
      .map(field => field.fieldKey)
      .filter(fieldKey => visibleKeySet.has(fieldKey) && findRootFieldRule(source, fieldKey) == null)

    options.visibleFieldKeys.value = [
      ...filledKeys,
      ...emptyKeys,
    ]
  }

  /**
   * 往基础筛选栏加一个还没展示的字段；只改栏位，不立刻生成规则
   *
   * @param fieldKey 要加入的字段标识
   */
  function addVisibleField(fieldKey: string) {
    if (options.mode.value !== FILTER_VIEW_TYPE.BASIC || options.visibleFieldKeys.value.includes(fieldKey)) {
      return
    }
    if (options.fields.value.every(field => field.fieldKey !== fieldKey)) {
      return
    }
    options.visibleFieldKeys.value = [
      ...options.visibleFieldKeys.value,
      fieldKey,
    ]
    options.preventDefaultViewRestore()
  }

  /**
   * 移除普通栏位及其草稿规则；固定字段和必备字段始终保留
   *
   * @param fieldKey 要移除的字段标识
   */
  function removeVisibleField(fieldKey: string) {
    const field = options.fields.value.find(item => item.fieldKey === fieldKey)

    if (field == null || field.basicBarPinned || field.queryRequired) {
      return
    }
    options.visibleFieldKeys.value = options.visibleFieldKeys.value.filter(item => item !== fieldKey)
    options.basicFilterDraft.value = removeRootFieldRule(options.basicFilterDraft.value, fieldKey)
    options.preventDefaultViewRestore()
  }

  /**
   * 只改基础筛选草稿，不碰已应用条件；点搜索才查询
   * 校验失败也要把非法值留在草稿里，否则下一次搜索会把上一次合法值再交出去
   *
   * @param fieldKey 字段标识
   * @param value 控件值；按空值规则处理后可能删除该规则
   * @returns 当前草稿是否通过校验
   */
  function updateBasicFieldValue(fieldKey: string, value: unknown) {
    // 1. 确认字段仍可使用，保留用户当前选择的操作符
    const field = options.fields.value.find(item => item.fieldKey === fieldKey)

    if (field == null) {
      return false
    }

    let next: FilterGroup | undefined

    const operator = getBasicFieldOperator(fieldKey) ?? field.defaultOperator

    // 2. 空值移除普通规则，必备字段保留空规则；非空值写入新的规则副本
    if (isEmptyBasicValue(field, value, operator)) {
      next = field.queryRequired
        ? upsertRootFieldRule(options.basicFilterDraft.value, {
            nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
            fieldKey,
            operator,
          })
        : removeRootFieldRule(options.basicFilterDraft.value, fieldKey)
    }
    else {
      const rule = {
        nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
        fieldKey,
        operator,
        ...(operatorNeedsValue(operator)
          ? {
              value: cloneFilterPayload(value),
            }
          : {}),
      } satisfies FilterRule

      next = upsertRootFieldRule(options.basicFilterDraft.value, rule)
    }

    // 3. 先保留用户输入，再校验并定位错误；校验失败也不恢复旧值
    options.basicFilterDraft.value = next
    options.preventDefaultViewRestore()
    options.clearFilterErrorFeedback()

    if (next != null) {
      const nextDraft = toDraft(next)

      const issue = validateDraft(nextDraft, options.fields.value, t)[0]

      if (issue != null) {
        if (options.mode.value === FILTER_VIEW_TYPE.BASIC) {
          options.replaceFilterDraft(nextDraft)
        }
        options.showIssue(issue)
        return false
      }
    }

    return true
  }

  /**
   * 把单元格原始值写入基础筛选草稿；只改草稿，不查询
   *
   * @param fieldKey 与列 id 相同的字段标识
   * @param value 单元格原始值
   * @returns 字段对得上且值已写入草稿时为 true
   */
  function fillBasicCell(fieldKey: string, value: unknown) {
    if (options.mode.value !== FILTER_VIEW_TYPE.BASIC) {
      return false
    }

    const field = options.fields.value.find(item => item.fieldKey === fieldKey)

    if (field == null) {
      return false
    }

    const nextValue = toBasicCellValue(field, value, getBasicFieldOperator(fieldKey))

    if (nextValue === undefined) {
      return false
    }
    if (!options.visibleFieldKeys.value.includes(fieldKey)) {
      addVisibleField(fieldKey)
    }
    updateBasicFieldValue(fieldKey, nextValue)
    options.basicFillVersion.value += 1
    return true
  }

  /**
   * 把基础筛选草稿校验后写入已应用状态，并回到第一页
   * 控件改值本身不查询；搜索不取消当前选中的视图，和快照的差异由 modified 显示
   *
   * @returns 校验通过并已应用时为 true
   */
  function applyBasicFilter() {
    // 1. 归一化基础筛选草稿，校验失败时定位错误并中止查询
    const nextFilter = normalizeFilter(options.basicFilterDraft.value ?? createEmptyFilter())

    if (nextFilter != null) {
      const issue = validateDraft(toDraft(nextFilter), options.fields.value, t)[0]

      if (issue != null) {
        options.clearFilterErrorFeedback()
        options.showIssue(issue)
        return false
      }
    }

    // 2. 写入已应用条件，重排已填栏位并重置分页与错误反馈
    options.appliedFilter.value = nextFilter

    packFilledVisibleFields(options.appliedFilter.value)
    options.replaceFilterDraft(options.appliedFilter.value)
    options.preventDefaultViewRestore()
    options.resetPagination()
    options.clearFilterErrorFeedback()
    options.hideValidation()
    return true
  }

  return {
    getBasicFieldValue,
    hasBasicFieldValue,
    getBasicFieldOperator,
    updateBasicFieldValue,
    fillBasicCell,
    applyBasicFilter,
    packFilledVisibleFields,
    addVisibleField,
    removeVisibleField,
  }
}

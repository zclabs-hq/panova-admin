import type { FilterDraftIssue, FilterGroupDraft, FilterNodeDraft } from '@panova/framework/components/data-table'
import type { FilterExpressionLogic } from '@panova/framework/enums'
import type { FilterGroup, FilterOperator, TableFilterFieldResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import {
  canPreserveOperatorValue,
  cloneFilterPayload,
  containsRequiredRule,
  createEmptyFilter,
  createEmptyRule,
  createGroupDraft,
  createRule,
  defaultFilterValue,
  FILTER_GROUP_MAX_DEPTH,
  filterErrorMessage,
  findNode,
  locateNode,
  mergeRequiredDraft,
  mergeRequiredFilter,
  removeNodeByKey,
  toDraft,
  validateDraft,
} from '@panova/framework/components/data-table'
import { FILTER_EXPRESSION_LOGIC, FILTER_EXPRESSION_NODE_TYPE } from '@panova/framework/enums'
import { BizError } from '@panova/framework/service/request-error'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

interface UseTableFilterDraftOptions {
  /** 当前开放的筛选字段 */
  fields: Readonly<Ref<TableFilterFieldResult[]>>
  /** 当前已应用的筛选表达式 */
  appliedFilter: Readonly<Ref<FilterGroup | undefined>>
  /** 页面共享提示文案 */
  warning: Ref<string>
  /** 草稿发生用户修改后的回调 */
  onChanged: () => void
}

/**
 * 管理高级筛选草稿树、校验状态和节点编辑操作
 * @param options 字段目录、已应用条件、页面提示与草稿变化通知
 */
export function useTableFilterDraft(options: UseTableFilterDraftOptions) {
  const { t } = useI18n()

  /** 高级筛选草稿树；与已应用筛选分开保存，修改条件不会直接触发列表请求 */
  const draft = shallowRef<FilterGroupDraft>(toDraft(createEmptyFilter()))

  /** 首个需要定位的校验错误节点键 */
  const validationFocusKey = shallowRef<string>()

  /** 最近一次服务器返回的筛选校验消息 */
  const serverValidationMessage = shallowRef<string>()

  /** 是否向用户展示校验结果及其控制入口 */
  const { state: validationVisible, setTrue: showValidation, setFalse: hideValidation } = useBoolean()

  /** 客户端校验问题列表，随草稿变化实时计算 */
  const validationIssues = computed(() => validateDraft(draft.value, options.fields.value, t))

  /** 转换为节点定位格式的服务端校验问题 */
  const serverValidationIssue = computed(() => serverValidationMessage.value == null
    ? undefined
    : filterErrorMessage(draft.value, serverValidationMessage.value))

  /** 当前要显示的问题：提交或显式校验之后的客户端问题，加上本次请求返回的服务端问题 */
  const visibleIssues = computed(() => {
    const clientIssues = validationVisible.value
      ? validationIssues.value
      : []

    return serverValidationIssue.value == null
      ? clientIssues
      : [...clientIssues, serverValidationIssue.value]
  })

  /** 按节点键组织的最终校验提示 */
  const validationErrors = computed<Readonly<Record<string, string>>>(() =>
    Object.fromEntries(visibleIssues.value.map(issue => [issue.key, issue.message])))

  /** 未填值的节点键，编辑器据此换成调用方的说法，不比较文案 */
  const missingValueKeys = computed<ReadonlySet<string>>(() =>
    new Set(visibleIssues.value.filter(issue => issue.code === 'enterValue').map(issue => issue.key)))

  /** 当前客户端校验的第一条问题，用于定位焦点 */
  const firstValidationIssue = computed(() => validationIssues.value[0])

  /**
   * 用指定表达式或已生成草稿替换当前草稿
   * @param filter 准备恢复到编辑器的筛选表达式
   */
  function replaceFilterDraft(filter?: FilterGroup | FilterGroupDraft) {
    if (filter != null && 'key' in filter) {
      draft.value = mergeRequiredDraft(filter, options.fields.value)
      return
    }
    draft.value = toDraft(mergeRequiredFilter(filter ?? createEmptyFilter(), options.fields.value) ?? createEmptyFilter())
  }

  /** 清除已完成定位的校验焦点 */
  function clearValidationFocus() {
    validationFocusKey.value = undefined
  }

  /** 清除筛选错误提示、节点定位和页面警告 */
  function clearFilterErrorFeedback() {
    serverValidationMessage.value = undefined
    validationFocusKey.value = undefined
    options.warning.value = ''
  }

  /**
   * 展示并定位指定草稿错误
   * @param issue 需要聚焦的校验问题及其节点路径
   */
  function showIssue(issue: FilterDraftIssue) {
    options.warning.value = issue.message
    validationFocusKey.value = issue.key
    showValidation()
  }

  /**
   * 先改副本；找不到目标节点时，原草稿不会留下改到一半的内容
   * @param update 对独立草稿副本执行的变更回调
   */
  function updateDraft(update: (next: FilterGroupDraft) => boolean) {
    const next = cloneFilterPayload(draft.value)

    if (!update(next)) {
      return false
    }

    draft.value = next
    options.onChanged()
    clearFilterErrorFeedback()
    return true
  }

  /**
   * 处理列表查询中可定位到筛选节点的业务错误
   * @param error 服务器返回的筛选失败，用于提取可定位的错误
   */
  function handleQueryError(error: unknown) {
    if (!(error instanceof BizError)) {
      return
    }

    // 服务端路径对应的是已提交表达式，不能拿仍在编辑的草稿去套 children 下标
    const nextDraft = toDraft(options.appliedFilter.value ?? createEmptyFilter())

    const issue = filterErrorMessage(nextDraft, error.message)

    if (issue == null) {
      return
    }

    draft.value = nextDraft
    serverValidationMessage.value = error.message
    options.warning.value = issue.message
    validationFocusKey.value = issue.key
    hideValidation()
  }

  /**
   * 在目标分组内新增规则，未指定字段时先留下空规则供立刻选择
   * @param fieldKey 新规则初选字段键，可为空
   * @param parentKey 新规则所在父组键，未传时使用根组
   */
  function addRule(fieldKey?: string, parentKey?: string) {
    updateDraft((next) => {
      const parent = findNode(next, parentKey ?? next.key)

      if (parent?.nodeType !== FILTER_EXPRESSION_NODE_TYPE.GROUP) {
        return false
      }

      if (fieldKey == null || fieldKey.length === 0) {
        parent.children = [
          ...parent.children,
          createEmptyRule(),
        ]
        return true
      }

      const field = options.fields.value.find(item => item.fieldKey === fieldKey) ?? options.fields.value[0]

      if (field == null) {
        return false
      }
      if (field.queryRequired && containsRequiredRule(next, options.fields.value)) {
        return false
      }

      parent.children = [
        ...parent.children,
        createRule(field),
      ]
      return true
    })
  }

  /**
   * 在目标分组内新增嵌套分组
   * @param parentKey 新分组所在父组键，未传时使用根组
   */
  function addGroup(parentKey?: string) {
    updateDraft((next) => {
      const targetKey = parentKey ?? next.key

      const located = locateNode(next, targetKey)

      if (located?.node.nodeType !== FILTER_EXPRESSION_NODE_TYPE.GROUP || located.depth >= FILTER_GROUP_MAX_DEPTH) {
        return false
      }
      located.node.children = [
        ...located.node.children,
        createGroupDraft(),
      ]
      return true
    })
  }

  /**
   * 删除任意规则或非根分组
   * @param key 需要删除的节点键
   */
  function removeNode(key: string) {
    if (key !== draft.value.key) {
      updateDraft((next) => {
        const node = findNode(next, key)

        return node != null && !containsRequiredRule(node, options.fields.value) && removeNodeByKey(next, key)
      })
    }
  }

  /**
   * 应用同一分组内的拖拽顺序；只接受当前直接子节点的完整排列
   * @param parentKey 需要替换子节点顺序的父分组键
   * @param nodes 拖动后该分组的完整子节点列表
   */
  function reorderNodes(parentKey: string, nodes: FilterNodeDraft[]) {
    updateDraft((next) => {
      const parent = findNode(next, parentKey)

      if (parent?.nodeType !== FILTER_EXPRESSION_NODE_TYPE.GROUP || parent.children.length !== nodes.length) {
        return false
      }

      // 拖拽只能调整顺序，不能借此插入其他分组的节点或删除已有节点
      const currentKeys = new Set(parent.children.map(node => node.key))

      const nextKeys = new Set(nodes.map(node => node.key))

      if (nextKeys.size !== nodes.length || nodes.some(node => !currentKeys.has(node.key))) {
        return false
      }

      parent.children = cloneFilterPayload(nodes)
      return true
    })
  }

  /**
   * 更新分组连接方式
   * @param key 需要切换逻辑运算符的分组键
   * @param logic 分组新的 AND 或 OR 逻辑
   */
  function updateLogic(key: string, logic: FilterExpressionLogic) {
    updateDraft((next) => {
      const node = findNode(next, key)

      if (node?.nodeType !== FILTER_EXPRESSION_NODE_TYPE.GROUP) {
        return false
      }
      if (logic === FILTER_EXPRESSION_LOGIC.OR && containsRequiredRule(node, options.fields.value)) {
        return false
      }
      node.logic = logic
      return true
    })
  }

  /**
   * 更新规则字段并恢复字段默认值
   * @param key 需要切换字段的规则节点键
   * @param fieldKey 目标字段键
   */
  function updateRuleField(key: string, fieldKey: string) {
    const field = options.fields.value.find(item => item.fieldKey === fieldKey)

    if (field == null) {
      return
    }

    updateDraft((next) => {
      const node = findNode(next, key)

      if (node?.nodeType !== FILTER_EXPRESSION_NODE_TYPE.RULE) {
        return false
      }
      if (options.fields.value.some(item => item.fieldKey === node.fieldKey && item.queryRequired)) {
        return false
      }
      if (field.queryRequired && containsRequiredRule(next, options.fields.value)) {
        return false
      }
      node.fieldKey = fieldKey
      node.operator = field.defaultOperator
      node.value = field.defaultValue === undefined
        ? undefined
        : defaultFilterValue(field)
      return true
    })
  }

  /**
   * 更新规则操作符并清理不再需要的值
   * @param key 需要切换操作符的规则节点键
   * @param operator 新操作符，必须属于当前字段允许集合
   */
  function updateRuleOperator(key: string, operator: FilterOperator) {
    updateDraft((next) => {
      const node = findNode(next, key)

      if (node?.nodeType !== FILTER_EXPRESSION_NODE_TYPE.RULE) {
        return false
      }

      const previous = node.operator

      node.operator = operator

      // 单值、集合和区间的值结构不同；跨结构切换时沿用旧值会制造无效草稿
      if (!canPreserveOperatorValue(previous, operator)) {
        node.value = undefined
      }
      return true
    })
  }

  /**
   * 更新规则值
   * @param key 需要修改值的规则节点键
   * @param value 与当前字段和操作符匹配的草稿值
   */
  function updateRuleValue(key: string, value: unknown) {
    updateDraft((next) => {
      const node = findNode(next, key)

      if (node?.nodeType !== FILTER_EXPRESSION_NODE_TYPE.RULE) {
        return false
      }
      node.value = value
      return true
    })
  }

  return {
    draft,
    validationErrors,
    missingValueKeys,
    validationFocusKey,
    firstValidationIssue,
    replaceFilterDraft,
    clearValidationFocus,
    clearFilterErrorFeedback,
    showValidation,
    hideValidation,
    showIssue,
    handleQueryError,
    addRule,
    addGroup,
    removeNode,
    reorderNodes,
    updateLogic,
    updateRuleField,
    updateRuleOperator,
    updateRuleValue,
  }
}

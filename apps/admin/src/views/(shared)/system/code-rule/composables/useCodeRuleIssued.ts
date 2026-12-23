import type { CodeRuleResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { useQueryPagination } from '@panova/framework/composables/useQueryPagination'
import { SEARCH_DEBOUNCE_MS } from '@panova/framework/constants'
import { fetchCodeIssuedPage, fetchCodeSequenceList } from '@panova/framework/service/api'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { toOptionalText } from '@panova/utils/value'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { refDebounced } from '@vueuse/core'
import { computed, ref, shallowRef } from 'vue'

/** 查看生成记录的依赖 */
interface UseCodeRuleIssuedOptions {
  /** 平台代管的租户 ID，省略时查看当前工作区自己的编号 */
  tenantId: Ref<string | undefined>
  /** 查询缓存键前缀，随规则类别、租户和登录身份变化 */
  scope: Ref<(string | number | boolean)[]>
}

/**
 * 生成记录抽屉：上方是各计数键当前用到的流水值和下一个编号，下方按发出时间倒序分页列出已发编号，可按编号搜索
 * 只读，不需要调整流水值的权限
 *
 * @param options 依赖选项
 * @returns 抽屉状态、当前计数、已发编号和分页操作
 */
export function useCodeRuleIssued(options: UseCodeRuleIssuedOptions) {
  /** 抽屉开关 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 查看的规则；关闭后保留，避免关闭动画期间内容清空 */
  const rule = shallowRef<Nullable<CodeRuleResult>>(null)

  /** 输入中的编号关键字 */
  const keyword = ref('')

  /** 停止输入后才用于查询的关键字 */
  const searchKeyword = refDebounced(keyword, SEARCH_DEBOUNCE_MS)

  /** 页码，换关键字后回到第一页 */
  const paging = useQueryPagination([searchKeyword])

  /** 查看中的规则编码 */
  const ruleCode = computed(() => rule.value?.ruleCode ?? '')

  /** 抽屉打开且选了规则时才查询 */
  const enabled = computed(() => open.value && rule.value != null)

  /** 各计数键的当前流水值和下一个编号，每次打开都重新读取 */
  const sequenceQuery = useQuery({
    queryKey: computed(() => [...options.scope.value, 'sequence', ruleCode.value]),
    queryFn: ({ signal }) => fetchCodeSequenceList(ruleCode.value, options.tenantId.value, { signal }),
    enabled,
    staleTime: 0,
  })

  /** 已发编号，翻页时保留上一页直到新数据返回 */
  const issuedQuery = useQuery({
    queryKey: computed(() => [
      ...options.scope.value,
      'issued',
      ruleCode.value,
      searchKeyword.value.trim(),
      paging.pageNo.value,
      paging.pageSize.value,
    ]),
    queryFn: ({ signal }) => fetchCodeIssuedPage({
      ruleCode: ruleCode.value,
      pageNo: paging.pageNo.value,
      pageSize: paging.pageSize.value,
      codeValue: toOptionalText(searchKeyword.value),
    }, options.tenantId.value, { signal }),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 0,
  })

  /**
   * 维度的显示名称，找不到变量时显示编码
   *
   * @param code 变量编码
   * @returns 显示名称
   */
  function dimensionLabel(code: string): string {
    return rule.value?.variables.find(item => item.code === code)?.displayName ?? code
  }

  /**
   * 修改编号关键字，停止输入后才查询
   *
   * @param value 关键字
   */
  function setKeyword(value: string) {
    keyword.value = value
  }

  /**
   * 打开规则的生成记录
   *
   * @param target 编码规则
   */
  function handleOpenSheet(target: CodeRuleResult) {
    rule.value = target
    keyword.value = ''
    paging.reset()
    showSheet()
  }

  /** 关闭生成记录抽屉 */
  function handleCloseSheet() {
    hideSheet()
  }

  /** 手动刷新计数和已发编号 */
  async function refresh() {
    await Promise.all([
      sequenceQuery.refetch(),
      issuedQuery.refetch(),
    ])
  }

  return {
    open,
    rule,
    keyword,
    setKeyword,
    sequences: computed(() => sequenceQuery.data.value ?? []),
    rows: computed(() => issuedQuery.data.value?.data ?? []),
    pageState: paging.stateOf(issuedQuery.data),
    loading: computed(() => sequenceQuery.isFetching.value || issuedQuery.isFetching.value),
    dimensionLabel,
    handlePageChange: paging.handlePageChange,
    handlePageSizeChange: paging.handlePageSizeChange,
    handleOpenSheet,
    handleCloseSheet,
    refresh,
  }
}

/** 生成记录抽屉的状态和操作 */
export type UseCodeRuleIssuedReturn = ReturnType<typeof useCodeRuleIssued>

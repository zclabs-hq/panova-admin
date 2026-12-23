import type { CodeRuleResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { fetchCodeDateFormatList, fetchCodeRuleList, fetchCodeVariableList } from '@panova/framework/service/api'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

/** 编辑抽屉候选数据的依赖 */
interface UseCodeRuleLookupsOptions {
  /** 编辑抽屉是否打开，关闭时不请求 */
  open: Ref<boolean>
  /** 是否租户新增，此时需要从平台规则中选择 */
  tenantCreate: Ref<boolean>
  /** 查询缓存键前缀，随规则类别、租户和登录身份变化 */
  scope: Ref<(string | number | boolean)[]>
  /** 当前已有的规则，从平台规则新增时排除这些编码 */
  rules: Ref<CodeRuleResult[]>
}

/**
 * 编辑抽屉的候选数据，含日期格式、内置变量和可复制的平台规则
 *
 * @param options 依赖选项
 * @returns 日期格式、内置变量、平台规则候选及其加载状态
 */
export function useCodeRuleLookups(options: UseCodeRuleLookupsOptions) {
  /** 日期段允许的格式 */
  const dateFormatQuery = useQuery({
    queryKey: computed(() => [...options.scope.value, 'date-formats']),
    queryFn: ({ signal }) => fetchCodeDateFormatList({ signal }),
    enabled: options.open,
  })

  /** 内置变量及显示名称 */
  const variableQuery = useQuery({
    queryKey: computed(() => [...options.scope.value, 'built-in-variables']),
    queryFn: ({ signal }) => fetchCodeVariableList({ signal }),
    enabled: options.open,
  })

  /** 候选平台规则，只在租户新增时加载 */
  const platformRuleQuery = useQuery({
    queryKey: computed(() => [...options.scope.value, 'platform-rules']),
    queryFn: ({ signal }) => fetchCodeRuleList({ signal }),
    enabled: computed(() => options.open.value && options.tenantCreate.value),
    staleTime: 0,
  })

  /** 尚未创建租户规则的平台规则 */
  const sourceCandidates = computed(() => {
    const existing = new Set(options.rules.value.map(rule => rule.ruleCode))

    return (platformRuleQuery.data.value ?? []).filter(rule => !existing.has(rule.ruleCode))
  })

  return {
    dateFormats: computed(() => dateFormatQuery.data.value ?? []),
    builtInVariables: computed(() => variableQuery.data.value ?? []),
    sourceCandidates,
    sourceLoading: computed(() => platformRuleQuery.isFetching.value),
  }
}

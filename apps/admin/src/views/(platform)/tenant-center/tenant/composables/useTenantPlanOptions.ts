import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { MaybeRefOrGetter } from 'vue'
import { fetchTenantPlanOptions } from '@panova/framework/service/api'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'

/** 租户表单可选套餐查询的输入 */
interface UseTenantPlanOptionsParams {
  /** 当前编辑租户已选的套餐 ID，保留已停用的原套餐 */
  currentPlanId: MaybeRefOrGetter<string | undefined>
  /** 仅在新增或编辑抽屉打开时拉取选项 */
  enabled: MaybeRefOrGetter<boolean>
}

/**
 * 租户订阅套餐下拉选项与默认有效天数读取，由租户页注入给表单抽屉
 *
 * @param params 当前套餐 ID 与查询开关
 * @returns 套餐选项、加载态与按 ID 查找默认有效天数的方法
 */
export function useTenantPlanOptions(params: UseTenantPlanOptionsParams) {
  /** 启用套餐，编辑时保留当前已分配的停用套餐 */
  const query = useQuery({
    queryKey: computed(() => [
      'tenant-plan',
      'options',
      toValue(params.currentPlanId),
    ]),
    queryFn: () => fetchTenantPlanOptions(toValue(params.currentPlanId)),
    enabled: params.enabled,
  })

  /** 套餐下拉选项 */
  const options = computed<SelectOption[]>(() => (query.data.value ?? []).map(plan => ({
    value: plan.id,
    label: plan.name,
  })))

  /**
   * 按套餐 ID 读取预设有效天数，新建选择套餐时用于预填到期日
   *
   * @param planId 选中的套餐 ID
   * @returns 预设有效天数，未配置时为 undefined
   */
  function findDefaultDays(planId: string): number | undefined {
    return query.data.value?.find(plan => plan.id === planId)?.defaultDays
  }

  return {
    options,
    loading: query.isFetching,
    findDefaultDays,
  }
}

/** 租户订阅套餐可选项返回类型 */
export type UseTenantPlanOptionsReturn = ReturnType<typeof useTenantPlanOptions>

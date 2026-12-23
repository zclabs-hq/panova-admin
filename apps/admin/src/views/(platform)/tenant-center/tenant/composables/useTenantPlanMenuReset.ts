import type { TenantPlanMenuPreviewResult } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import { fetchTenantPlanMenuPreview, fetchTenantPlanMenuReset } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { computed, ref, shallowRef, toValue, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/** 按套餐重置租户菜单所需的上下文 */
interface UseTenantPlanMenuResetOptions {
  /** 当前查看的租户 ID */
  tenantId: MaybeRefOrGetter<Nullish<string>>
  /** 预览和提交后用于刷新模块菜单树与租户版本 */
  onSuccess: () => Promise<void>
}

/**
 * 按套餐重置租户菜单的预览与提交流程，由模块开通页注入重置弹窗
 *
 * @param options 当前租户与刷新回调
 * @returns 权限、预览弹窗状态、差异清单以及打开预览和提交方法
 */
export function useTenantPlanMenuReset(options: UseTenantPlanMenuResetOptions) {
  const { t } = useI18n()

  /** 菜单重置操作权限 */
  const auth = useAuthStore()

  /** 忽略关闭弹窗或切换租户后返回的旧预览 */
  const guard = useRaceGuard()

  /** 菜单重置确认弹窗状态 */
  const { state: open, setTrue: showDialog, setFalse: hideDialog, setValue: setOpen } = useBoolean()

  /** 防止重复提交重置操作 */
  const { state: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean()

  /** 带套餐和租户版本的菜单变更预览 */
  const preview = shallowRef<TenantPlanMenuPreviewResult>()

  /** 预览所属租户，避免切换租户后误用 */
  const previewTenant = ref('')

  /** 是否具备激活租户菜单权限 */
  const canReset = computed(() => auth.hasPerm('sys:tenant-menu:activate'))

  /** 预览是否包含实际菜单变更 */
  const changed = computed(() => (preview.value?.addedIds.length ?? 0) + (preview.value?.removedIds.length ?? 0) > 0)

  watch(() => toValue(options.tenantId), () => {
    guard.invalidate()
    hideDialog()
    preview.value = undefined
    previewTenant.value = ''
  })

  /** 获取当前套餐的真实菜单差异并打开确认弹窗 */
  async function openMenuResetPreview() {
    // 1. 发起请求时记录目标租户，避免返回前切换租户后显示错误结果
    const id = toValue(options.tenantId)

    if (!id)
      return

    await guard.run(async (isStale) => {
      const value = await fetchTenantPlanMenuPreview(id)

      // 2. 仅接收当前租户的最新预览，保存时沿用这次预览的版本
      if (!isStale() && id === toValue(options.tenantId)) {
        preview.value = value
        previewTenant.value = id
        showDialog()
      }
    })
  }

  /** 提交已预览版本的按套餐重置，保留租户其他资料和单独配额 */
  async function submitMenuReset() {
    // 1. 仅提交已查看且包含变更的预览，由后端核对租户和套餐版本
    if (!preview.value || !changed.value || !previewTenant.value)
      return

    startSaving()
    try {
      await fetchTenantPlanMenuReset(previewTenant.value, {
        planId: preview.value.planId,
        tenantVersion: preview.value.tenantVersion,
        planVersion: preview.value.planVersion,
        expectedMenuIds: preview.value.menuIds,
      })

      // 2. 保存成功后关闭预览，再刷新菜单和租户详情
      hideDialog()
      await options.onSuccess()
      toast.success(t('common.updateSuccess'))
    }
    finally {
      stopSaving()
    }
  }

  return {
    open,
    setOpen,
    saving,
    loadingPreview: guard.loading,
    preview,
    changed,
    canReset,
    openMenuResetPreview,
    submitMenuReset,
  }
}

/** 按套餐重置租户菜单状态返回类型 */
export type UseTenantPlanMenuResetReturn = ReturnType<typeof useTenantPlanMenuReset>

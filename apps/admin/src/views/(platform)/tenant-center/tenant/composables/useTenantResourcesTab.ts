import type { TenantQuotaValues, TenantResult } from '@panova/framework/service/api'
import { t } from '@panova/framework/locales'
import { fetchTenantQuotaUpdate } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { isEqual } from 'es-toolkit'
import { computed, ref, watch } from 'vue'
import { isTenantArchived } from '../shared'

/** 资源页签复用租户详情查询 */
interface TenantResourcesOptions {
  /** 详情查询返回的租户，带用量 */
  tenant: () => Nullish<TenantResult>
  /** 详情正在读取 */
  isLoading: () => boolean
  /** 当前账号可修改租户 */
  canUpdate: () => boolean
  /** 保存后刷新详情和列表 */
  onSaved: () => Promise<void>
}

/**
 * 编辑和保存租户的单独额度，刷新详情时保留尚未保存的修改
 * 保存时携带当前详情中的版本号，由后端检查版本是否仍一致
 * @param options 租户详情与权限
 * @returns 额度草稿、套餐默认值和保存操作
 */
export function useTenantResourcesTab(options: TenantResourcesOptions) {
  const { state: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean()

  /** 单独额度草稿，缺少的键继承套餐 */
  const draft = ref<TenantQuotaValues>({})

  /** 当前包含用量的租户详情，保存时使用其中的版本号 */
  const base = computed(() => {
    const tenant = options.tenant()

    return tenant?.usage ? tenant : null
  })

  /** 用量记录带有当前套餐的默认额度 */
  const defaults = computed(() => Object.fromEntries((base.value?.usage ?? []).map(row => [row.code, row.planLimit])))

  /** 草稿与已保存的单独额度不同 */
  const dirty = computed(() => Boolean(base.value) && !isEqual(draft.value, base.value?.quotaOverrides ?? {}))

  /** 每项为 -1 或非负整数 */
  const valid = computed(() => Object.values(draft.value).every(value => Number.isSafeInteger(value) && value >= -1))

  /** 归档租户和无修改权限时只读 */
  const canEdit = computed(() => Boolean(base.value) && options.canUpdate() && !isTenantArchived(base.value))

  /** 只读、保存或刷新中锁定输入 */
  const disabled = computed(() => !canEdit.value || saving.value || options.isLoading())

  /** 有效且有修改时可保存 */
  const canSave = computed(() => !disabled.value && dirty.value && valid.value)

  /**
   * 更新草稿
   * @param value 完整的单独额度
   */
  function setDraft(value: TenantQuotaValues) {
    draft.value = value
  }

  /** 撤销草稿 */
  function reset() {
    draft.value = { ...base.value?.quotaOverrides }
  }

  /** 提交单独额度，同时携带当前详情中的版本号 */
  async function save() {
    const tenant = base.value

    if (!tenant || !canSave.value)
      return
    startSaving()
    try {
      await fetchTenantQuotaUpdate(tenant.id, {
        version: tenant.version,
        quotaOverrides: { ...draft.value },
      })
      await options.onSaved()
      reset()
      toast.success(t('common.updateSuccess'))
    }
    catch (error) {
      // 保留草稿，保存失败不应替换整个租户详情页
      toastRequestError(error)
    }
    finally {
      stopSaving()
    }
  }

  // 切换租户时丢弃草稿；同一租户刷新后仅在没有未保存修改时更新
  watch(() => base.value?.id, reset, { immediate: true })
  watch(() => base.value?.quotaOverrides, (_, previous) => {
    if (isEqual(draft.value, previous ?? {}))
      reset()
  })

  return {
    tenant: base,
    draft,
    defaults,
    dirty,
    saving,
    canEdit,
    disabled,
    canSave,
    setDraft,
    reset,
    save,
  }
}

export type UseTenantResourcesTabReturn = ReturnType<typeof useTenantResourcesTab>

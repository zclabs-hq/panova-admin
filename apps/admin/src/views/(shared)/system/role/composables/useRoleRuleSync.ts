import type { SysRoleResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { invalidateTableInitializations } from '@panova/framework/composables/table-filter'
import { isCancel } from '@panova/framework/service/request'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { computed, onScopeDispose, shallowReactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/** 各类角色规则面板提供的读取、应用与重置步骤 */
export interface UseRoleRuleSyncOptions<T> {
  /**
   * 读取目标角色当前需要展示的规则数据
   * @param roleId 目标角色 ID
   */
  fetch: (roleId: string) => Promise<T>
  /**
   * 从读取结果中提取版本号
   * @param result fetch 的返回值
   */
  getVersion: (result: T) => number
  /**
   * 把读取结果写入草稿与已保存快照，只在结果仍属于当前角色时调用
   * @param result fetch 的返回值
   */
  apply: (result: T) => void
  /** 切换角色时清空上一个角色的草稿和展示状态 */
  reset: () => void
  /** 返回当前草稿引用，保存结束时据此判断请求期间是否有新编辑 */
  getDraft: () => unknown
}

/**
 * 按角色加载和保存规则的公共流程，处理过期加载、按角色登记的保存请求和提示时机
 * 调用前须先声明 options 回调会用到的状态，角色监听立即执行时会调用 reset
 * @param role 当前选中角色
 * @param options 具体规则的读取、应用、重置与草稿快照步骤
 */
export function useRoleRuleSync<T>(
  role: Ref<SysRoleResult | null | undefined>,
  options: UseRoleRuleSyncOptions<T>,
) {
  const { t } = useI18n()

  /** 使较早的规则加载结果失效 */
  const { loading, run: runLoad, invalidate: invalidateLoad } = useRaceGuard()

  /** 按角色记录尚未完成的保存请求，切换角色后仍保留其提交状态 */
  const pendingSaves = shallowReactive(new Map<string, Promise<unknown>>())

  /** 只锁定正在保存的角色，其他角色仍可独立编辑 */
  const saving = computed(() => pendingSaves.has(role.value?.id ?? ''))

  /** 加载失败时禁止保存，保留重试入口 */
  const { state: loadError, setValue: setLoadError } = useBoolean()

  /** 最近一次加载或保存返回的角色版本号 */
  let version: number | undefined

  /** 已选中角色且不在加载、保存或加载失败状态时才允许编辑和保存 */
  const canEdit = computed(() => Boolean(role.value?.id) && !loading.value && !saving.value && !loadError.value)

  /** 按当前角色加载规则，同一角色尚在保存时先等提交结束 */
  async function load() {
    // 1. 固定目标角色，先等待该角色尚未完成的保存请求
    const roleId = role.value?.id

    if (!roleId)
      return

    setLoadError(false)
    await runLoad(async (isStale) => {
      try {
        // 保存流程负责处理提交错误，等待结束后再读，避免取得提交前的旧规则
        await pendingSaves.get(roleId)?.catch(() => undefined)
        if (isStale() || role.value?.id !== roleId)
          return

        // 2. 读取规则数据，期间切换角色或再次加载时丢弃本次结果
        const result = await options.fetch(roleId)

        if (isStale() || role.value?.id !== roleId)
          return

        // 3. 仅更新仍在编辑的角色
        version = options.getVersion(result)
        options.apply(result)
      }
      catch (error) {
        if (!isStale() && role.value?.id === roleId) {
          setLoadError(true)
          toastRequestError(error)
        }
      }
    })
  }

  /**
   * 按角色登记保存请求，只有仍是同一角色且草稿未变时才更新状态并提示
   * @param submit 向后端提交当前角色规则的请求
   * @param onSaved 保存成功且草稿未变时更新已保存内容
   */
  async function save(submit: (roleId: string, version: number) => Promise<number>, onSaved: () => void) {
    // 1. 固定目标角色与发起保存时的草稿引用，识别请求期间是否产生新改动
    const roleId = role.value?.id

    if (!roleId || version === undefined)
      return

    const submittedVersion = version

    const submittedDraft = options.getDraft()

    // 2. 按角色登记提交请求，切回该角色时加载流程会等待同一请求
    const request = submit(roleId, submittedVersion)

    pendingSaves.set(roleId, request)
    try {
      const updated = await request

      if (updated !== submittedVersion)
        void invalidateTableInitializations()

      if (role.value?.id === roleId) {
        version = updated
        if (options.getDraft() === submittedDraft) {
          onSaved()
          toast.success(t('common.saveSuccess'))
        }
      }
    }
    catch (error) {
      // 3. 除主动取消外，即使请求期间切换了角色或页签也提示保存失败，仅清理本次登记的请求
      if (!isCancel(error))
        toastRequestError(error)
    }
    finally {
      if (pendingSaves.get(roleId) === request)
        pendingSaves.delete(roleId)
    }
  }

  watch(() => role.value?.id, () => {
    invalidateLoad()
    setLoadError(false)
    version = undefined
    options.reset()
    void load()
  }, { immediate: true })

  onScopeDispose(invalidateLoad)

  return {
    loading,
    saving,
    loadError,
    canEdit,
    load,
    save,
  }
}

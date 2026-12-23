import type { SysUserRow, UserLoginLockResult } from '@panova/framework/service/api'
import { fetchUserLoginLocks, fetchUserLoginUnlock } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * 查看并解除平台用户登录锁定的抽屉流程：打开时按用户拉取各登录方式的失败次数和剩余锁定时长
 *
 * @returns 抽屉开关、加载与提交状态、当前行、锁定状态以及打开、解锁、关闭方法
 */
export function useUserLoginLock() {
  const { t } = useI18n()

  /** 登录锁定抽屉的开关状态 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 解除锁定请求进行中，防止重复提交 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 连续打开不同用户时，只允许最后一次请求写回状态 */
  const { loading, run, invalidate } = useRaceGuard()

  /** 当前查看登录锁定的用户 */
  const row = shallowRef<Nullable<SysUserRow>>(null)

  /** 账号、邮箱、手机号各自的锁定状态 */
  const locks = shallowRef<UserLoginLockResult[]>([])

  /** 有锁定或失败记录时才能解除，全部为 0 时禁用解除按钮 */
  const unlockable = computed(() =>
    locks.value.some(lock => lock.failureCount > 0 || lock.lockRemainingSeconds > 0))

  /**
   * 按用户重新查询锁定状态，快速切换用户时较早的响应不能覆盖当前用户
   *
   * @param target 要查询的用户行
   */
  async function load(target: SysUserRow) {
    await run(async (isStale) => {
      try {
        const list = await fetchUserLoginLocks(target.id)

        if (isStale())
          return
        locks.value = list
      }
      catch (error) {
        if (!isStale())
          toastRequestError(error)
      }
    })
  }

  /**
   * 打开抽屉并加载该用户的登录锁定状态
   *
   * @param target 要查看的用户行
   */
  async function handleOpenSheet(target: SysUserRow) {
    row.value = target
    locks.value = []
    showSheet()
    await load(target)
  }

  /** 解除当前用户的登录锁定，成功后重新查询，展示清零后的状态 */
  async function handleUnlock() {
    if (!row.value || loading.value || submitting.value)
      return
    startSubmit()
    try {
      await fetchUserLoginUnlock(row.value.id)
      toast.success(t('page.system.user.loginLock.unlocked'))
      await load(row.value)
    }
    finally {
      stopSubmit()
    }
  }

  /** 关闭抽屉并作废尚未返回的锁定状态请求 */
  function handleCloseSheet() {
    invalidate()
    hideSheet()
  }

  return {
    open,
    loading,
    submitting,
    row,
    locks,
    unlockable,
    handleOpenSheet,
    handleUnlock,
    handleCloseSheet,
  }
}

export type UseUserLoginLockReturn = ReturnType<typeof useUserLoginLock>

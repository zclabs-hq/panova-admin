import type { IdentityStatus } from '@panova/framework/enums'
import type { ContactIdentityType, IdentityStatusResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, IDENTITY_STATUS } from '@panova/framework/enums'
import { fetchUserIdentities, fetchUserIdentityRemove } from '@panova/framework/service/api'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * 平台和工作区编辑用户时共用的登录方式状态：查询邮箱、手机号是否已验证，解除已验证的一项
 * 解除后联系方式保留，用户需要在个人中心重新验证才能再用它登录
 *
 * @param userId 正在编辑的用户 ID；为空时不查询
 * @returns 各项状态和解除确认流程
 */
export function useUserIdentities(userId: Ref<Nullable<string>>) {
  const { t } = useI18n()

  /** 身份类型字典 */
  const identityTypeDict = useDict(DICT_TYPE.IDENTITY_TYPE)

  /** 编辑抽屉打开期间的登录方式状态 */
  const query = useQuery({
    queryKey: computed(() => [
      'system',
      'user',
      userId.value,
      'identities',
    ]),
    queryFn: () => fetchUserIdentities(userId.value ?? ''),
    enabled: computed(() => Boolean(userId.value)),
  })

  /** 查询完成后的状态列表 */
  const statuses = computed<IdentityStatusResult[]>(() => (userId.value ? query.data.value : null) ?? [])

  /**
   * 取一项联系方式的状态
   *
   * @param identityType 邮箱或手机号
   * @returns 状态，还没查到时为空
   */
  function findStatus(identityType: ContactIdentityType): Nullable<IdentityStatusResult> {
    return statuses.value.find(item => item.identityType === identityType) ?? null
  }

  /**
   * 取一项联系方式的验证状态
   *
   * @param identityType 邮箱或手机号
   * @returns 验证状态，还没查到时为空
   */
  function statusOf(identityType: ContactIdentityType): Nullable<IdentityStatus> {
    return findStatus(identityType)?.status ?? null
  }

  /**
   * 联系方式输入框下的提示：已验证的地址改动后不能再用于登录
   *
   * @param identityType 邮箱或手机号
   * @returns 提示文案，未验证时为空
   */
  function verifiedHint(identityType: ContactIdentityType): string {
    return statusOf(identityType) === IDENTITY_STATUS.VERIFIED
      ? t('page.system.user.identity.verifiedHint')
      : ''
  }

  /** 解除已验证的邮箱或手机号，确认后写入操作日志 */
  const removeAction = useConfirmAction<IdentityStatusResult>({
    api: row => fetchUserIdentityRemove(userId.value ?? '', row.identityType),
    message: row => row
      ? t('page.system.user.identity.removeConfirm', {
          name: identityTypeDict.label(row.identityType),
          value: row.maskedValue ?? '',
        })
      : '',
    successMessage: () => t('page.system.user.identity.removed'),
    onSuccess: async () => {
      await query.refetch()
    },
  })

  return {
    statuses,
    findStatus,
    statusOf,
    verifiedHint,
    remove: removeAction,
  }
}

export type UseUserIdentitiesReturn = ReturnType<typeof useUserIdentities>

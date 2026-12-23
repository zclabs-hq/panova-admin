import type { CurrentUserProfileUpdateParams } from '@panova/framework/service/api'
import type { ProfileFormValues } from '../shared'
import { fetchUpdateCurrentUserProfile } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useMutation } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildProfileUpdateParams, countProfileFormChanges } from '../shared'

/**
 * 个人资料的保存；资料表单常驻编辑，没有改动时不提交
 *
 * @returns 当前用户资料、保存状态与提交方法
 */
export function useProfileEdit() {
  const { t } = useI18n()

  /** 当前用户资料及保存后的本地更新入口 */
  const authStore = useAuthStore()

  /** 当前登录用户的资料 */
  const user = computed(() => authStore.userProfile)

  /** 保存资料并更新当前用户信息 */
  const mutation = useMutation({
    mutationFn: (params: CurrentUserProfileUpdateParams) => fetchUpdateCurrentUserProfile(params),
    onSuccess: (data) => {
      authStore.patchUserProfile(data)
      toast.success(t('page.profile.profileSaveSuccess'))
    },
  })

  /**
   * 有改动时提交资料
   *
   * @param value 当前表单值
   */
  function handleSubmit(value: ProfileFormValues) {
    if (user.value && countProfileFormChanges(value, user.value) > 0)
      mutation.mutate(buildProfileUpdateParams(value, user.value.version))
  }

  return {
    user,
    submitting: mutation.isPending,
    handleSubmit,
  }
}

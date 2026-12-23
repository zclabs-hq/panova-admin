import { fetchUpdateCurrentUserPassword } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useMutation } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'

/**
 * 当前用户的密码修改开关和保存
 *
 * @returns 编辑态开关、保存状态与提交方法
 */
export function useProfilePassword() {
  const { t } = useI18n()

  /** 密码表单是否处于编辑状态 */
  const {
    state: editing,
    setTrue: startEditing,
    setFalse: stopEditing,
  } = useBoolean()

  /** 提交新密码，成功后退出编辑状态 */
  const mutation = useMutation({
    mutationFn: fetchUpdateCurrentUserPassword,
    onSuccess: () => {
      stopEditing()
      toast.success(t('password.saveSuccess'))
    },
  })

  return {
    editing,
    submitting: mutation.isPending,
    startEditing,
    stopEditing,
    handleSubmit: mutation.mutate,
  }
}

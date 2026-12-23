import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useSystemSettingStore } from '@panova/framework/stores/system-setting'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { generatePassword, sha256 } from '@panova/utils/crypto'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/** 调用方传入的重置接口和确认文案；用户页传用户行，租户成员页传成员行 */
export interface UserResetPasswordOptions<TRow> {
  /**
   * 提交新密码摘要
   *
   * @param row 要重置的行
   * @param newPassword 新密码的 SHA-256 摘要
   */
  reset: (row: TRow, newPassword: string) => Promise<unknown>
  /**
   * 确认弹层的提示
   *
   * @param row 要重置的行
   */
  confirmMessage: (row: TRow) => string
}

/**
 * 用户和租户成员共用的密码重置流程：确认后提交摘要，明文只在结果弹层展示
 *
 * @param options 重置接口和确认文案
 * @returns 确认弹层、新密码结果弹层及其操作
 */
export function useUserResetPassword<TRow>(options: UserResetPasswordOptions<TRow>) {
  const { t } = useI18n()

  /** 当前生效的密码策略，随机密码长度不低于策略最小长度 */
  const settingStore = useSystemSettingStore()

  /** 明文结果弹层只在请求成功后打开 */
  const {
    state: resultOpen,
    setTrue: showResult,
    setFalse: hideResult,
  } = useBoolean()

  /** 新密码明文仅保留到本次结果弹层展示 */
  const plainPassword = shallowRef('')

  // 同一结果弹层也展示新建用户的初始密码，mode 用于切换文案
  const mode = shallowRef<'reset' | 'create'>('reset')

  /** 重置流程先确认目标用户，再提交密码摘要 */
  const resetAction = useConfirmAction<TRow>({
    api: async (row) => {
      const plain = generatePassword(settingStore.passwordRule.minLength)

      // 后端只接收摘要；明文保留到请求成功后展示一次
      const hashed = await sha256(plain)

      await options.reset(row, hashed)
      plainPassword.value = plain
    },
    message: row => row == null
      ? ''
      : options.confirmMessage(row),
    // 结果弹层已说明操作成功，无需重复提示
    onSuccess: () => {
      mode.value = 'reset'
      showResult()
    },
  })

  /**
   * 用结果弹层展示新建用户的初始密码
   *
   * @param plain 已生成的明文密码，例如新建用户的初始密码
   */
  function reveal(plain: string) {
    mode.value = 'create'
    plainPassword.value = plain
    showResult()
  }

  /** 新建用户与重置密码使用不同的结果标题 */
  const resultTitle = computed(() =>
    mode.value === 'create'
      ? t('page.system.user.createPasswordSuccess')
      : t('page.system.user.resetPasswordSuccess'),
  )

  /** 结果说明随初始密码或重置密码场景切换 */
  const resultDescription = computed(() =>
    mode.value === 'create'
      ? t('page.system.user.createPasswordResultDesc')
      : t('page.system.user.resetPasswordResultDesc'),
  )

  return {
    row: resetAction.row,
    handleOpenDialog: resetAction.handleOpenDialog,
    dialog: resetAction.dialog,
    reveal,
    result: {
      open: resultOpen,
      password: plainPassword,
      title: resultTitle,
      description: resultDescription,
      close: hideResult,
    },
  }
}

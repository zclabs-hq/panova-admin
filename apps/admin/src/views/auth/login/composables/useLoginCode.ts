import type { ContactIdentityType, VerifyCodeSendResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import type { PowCaptchaHandle } from './useLoginFlow'
import { fetchSendLoginCode } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useCountdown } from '@panova/utils/composables/useCountdown'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** 某种方式最近一次发送的地址、可以重发的时间和发送结果 */
interface LoginCodeSent {
  target: string
  resendAt: number
  result: VerifyCodeSendResult
}

/**
 * 登录验证码的发送与重发倒计时
 * 每次发送都带上新算的安全校验数据，发送后立即在后台准备下一份；邮箱和手机号分开计时，改了地址可以马上重新发送
 *
 * @param powCaptcha 登录页挂载的安全校验组件
 * @returns 发送状态、按方式和地址查询倒计时与发送结果的方法，以及发送操作
 */
export function useLoginCode(powCaptcha: Readonly<Ref<Nullable<PowCaptchaHandle>>>) {
  const { t } = useI18n()

  /** 重发倒计时 */
  const { secondsUntil, deadlineAfter } = useCountdown()

  /** 正在计算安全校验数据或等待发送结果 */
  const { state: sending, setTrue: startSending, setFalse: stopSending } = useBoolean()

  /** 邮箱和手机号各自最近一次的发送记录 */
  const sentByType = ref<Partial<Record<ContactIdentityType, LoginCodeSent>>>({})

  /**
   * 查找发往当前地址的发送记录；地址改过后不再沿用
   *
   * @param type 邮箱或手机号
   * @param target 当前填写的地址
   * @returns 发送记录，没有发送过或地址不同时为空
   */
  function findSent(type: ContactIdentityType, target: string): Nullable<LoginCodeSent> {
    const sent = sentByType.value[type]

    return sent && sent.target === target.trim()
      ? sent
      : null
  }

  /**
   * 距离可以重新发送还有多少秒
   *
   * @param type 邮箱或手机号
   * @param target 当前填写的地址
   * @returns 剩余秒数，可以发送时为 0
   */
  function resendSecondsOf(type: ContactIdentityType, target: string): number {
    const sent = findSent(type, target)

    return sent
      ? secondsUntil(sent.resendAt)
      : 0
  }

  /**
   * 发送登录验证码；失败时提示原因
   *
   * @param type 邮箱或手机号
   * @param target 填写的地址
   * @returns 是否发送成功
   */
  async function send(type: ContactIdentityType, target: string): Promise<boolean> {
    const trimmed = target.trim()

    startSending()
    try {
      // 1. 取出后台准备的安全校验结果，计算失败时不发送
      let powPayload: string | undefined
      try {
        powPayload = await powCaptcha.value?.getPayload()
      }
      catch {
        toast.error(t('auth.powFailedSend'))
        powCaptcha.value?.reset()
        return false
      }

      // 2. 发送并记录重发时间；这份校验结果已用掉，无论成败都准备下一份
      try {
        const result = await fetchSendLoginCode({ identityType: type, target: trimmed, powPayload })

        sentByType.value[type] = {
          target: trimmed,
          resendAt: deadlineAfter(result.resendSeconds),
          result,
        }
        return true
      }
      catch (error) {
        toastRequestError(error)
        return false
      }
      finally {
        powCaptcha.value?.reset()
      }
    }
    finally {
      stopSending()
    }
  }

  return {
    sending,
    findSent,
    resendSecondsOf,
    send,
  }
}

/** 登录验证码发送状态与操作，供验证码表单使用 */
export type UseLoginCodeReturn = ReturnType<typeof useLoginCode>

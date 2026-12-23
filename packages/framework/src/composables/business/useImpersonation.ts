import type { ImpersonationStartParams } from '@panova/framework/service/api'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { ROUTE_PATH } from '@panova/framework/constants'
import { RESULT_CODE } from '@panova/framework/enums'
import { getNamespace } from '@panova/framework/router/namespaces'
import {
  fetchImpersonationCurrent,
  fetchImpersonationEnd,
  fetchImpersonationStart,
} from '@panova/framework/service/api'
import { peekAuthRequestRevision } from '@panova/framework/service/auth-request-revision'
import { BizError } from '@panova/framework/service/request-error'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { getUserDisplayName } from '@panova/utils/display'
import { isCancel } from 'axios'
import { omit } from 'es-toolkit'
import { computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

/**
 * 判断异常是否为指定业务码的接口错误
 * @param error 捕获到的异常，可能不是接口错误
 * @param code 要匹配的业务码
 * @returns 是否为该业务码的接口错误
 */
function isBizCode(error: unknown, code: number): boolean {
  return error instanceof BizError && error.code === code
}

/**
 * 等新页面挂载、浏览器准备画下一帧时再撤掉遮罩；撤得太早，用户会看到还没渲染完的空布局
 * @returns 新页面挂载完成、下一帧绘制之前结束的 Promise
 */
async function waitForNextPaint() {
  await nextTick()
  await new Promise<void>(done => requestAnimationFrame(() => done()))
}

/**
 * 结束服务端进行中的代入；记录已经不是进行中时视为成功，避免前端回滚后卡在无法再次发起
 */
async function endServerSession() {
  try {
    await fetchImpersonationEnd()
  }
  catch (error) {
    if (!isBizCode(error, RESULT_CODE.IMPERSONATION_NOT_ACTIVE)) {
      throw error
    }
  }
}

/**
 * 管理管理员切换到租户用户身份的进入、退出和刷新恢复
 * 每个操作都禁止重复执行，避免登录状态混乱
 * @returns 当前身份切换信息、操作状态，以及进入、退出和恢复方法
 */
export function useImpersonation() {
  const { t } = useI18n()

  /** 当前身份、管理员凭证与代入快照状态 */
  const authStore = useAuthStore()

  const { replaceTo } = useNavigation()

  /** 发起代入时所在的页面，代入失败回滚后回到这里 */
  const route = useRoute()

  /** 启动代入请求的忙碌状态 */
  const {
    state: starting,
    setTrue: startStarting,
    setFalse: stopStarting,
  } = useBoolean()

  /** 结束代入请求的忙碌状态 */
  const {
    state: ending,
    setTrue: startEnding,
    setFalse: stopEnding,
  } = useBoolean()

  /** 恢复代入状态时的忙碌标记 */
  const {
    state: recovering,
    setTrue: startRecovering,
    setFalse: stopRecovering,
  } = useBoolean()

  /** 当前代入会话信息 */
  const session = computed(() => authStore.impersonation)

  /** 当前会话是否正处于代入模式 */
  const isImpersonating = computed(() => authStore.isImpersonating)

  /** 用新登录凭证重新读取用户信息；身份变成租户用户才算切换成功 */
  async function reloadTenantContext() {
    await authStore.initAuth()
    // 身份没有变成租户用户，交给调用处恢复管理员身份
    if (!authStore.isTenantWorkspace) {
      throw new Error(t('shell.impersonation.contextMismatch'))
    }
  }

  /** 恢复管理员身份；原登录凭证丢失时只能清空登录状态并返回登录页 */
  async function rollbackToAdminSession() {
    const restored = authStore.restoreAdminSession()

    if (!restored) {
      authStore.resetSession()
      await replaceTo(ROUTE_PATH.LOGIN)
      return
    }

    // 恢复管理员登录凭证后重新读取用户信息；过时或取消不能当成恢复成功
    await authStore.initAuth().catch((error: unknown) => {
      if (isCancel(error)) {
        throw error
      }
    })
    // 进入代入时原页面已经卸载，重新进入它，按恢复后的管理员身份渲染
    await replaceTo(route.fullPath)
  }

  /**
   * 恢复管理员身份并返回平台首页
   * @returns 是否恢复成功；找不到原登录凭证时返回 `false`，由调用处决定是否退出登录
   */
  async function restoreAdminAndReturnToPlatform(): Promise<boolean> {
    const restored = authStore.restoreAdminSession()

    if (!restored) {
      return false
    }

    await authStore.initAuth()
    await replaceTo(getNamespace('platform').defaultPath)
    return true
  }

  /**
   * 切换到租户用户身份；读取新用户信息失败时恢复管理员身份
   *
   * @param params 目标租户、用户和本次代入原因
   */
  async function start(params: ImpersonationStartParams) {
    // 1. 忽略重复点击，先请求服务端创建代入会话
    if (starting.value) {
      return
    }

    startStarting()
    try {
      const result = await fetchImpersonationStart(params)

      // 2. 显示遮罩并备份管理员凭证，再应用代入身份和加载租户工作区
      const targetName = getUserDisplayName({ realName: result.targetRealName, account: result.targetAccount })

      authStore.startSwitchingIdentity({
        from: result.actorRealName,
        to: targetName,
        message: t('shell.identitySwitch.impersonate', { name: targetName, tenant: result.targetTenantName }),
      })

      // 保存新登录凭证前，先备份管理员原登录凭证
      authStore.enterImpersonation(result, params)

      // 应用代入会话后的登录状态版本号，用于检查后续结果是否仍属于当前身份
      const startedRevision = peekAuthRequestRevision()

      try {
        await reloadTenantContext()
      }
      catch (error) {
        if (isCancel(error) || peekAuthRequestRevision() !== startedRevision) {
          throw error
        }

        // 3. 租户工作区加载失败时，先结束服务端代入会话，再恢复管理员身份
        await endServerSession().catch((endError: unknown) => {
          if (isCancel(endError) || peekAuthRequestRevision() !== startedRevision) {
            throw endError
          }
        })
        if (peekAuthRequestRevision() !== startedRevision) {
          throw error
        }
        await rollbackToAdminSession()
        toast.error(t('shell.impersonation.startRollback'))
        throw error
      }

      // 4. 工作区加载完成后进入租户首页，等待页面渲染后显示成功提示
      await replaceTo(getNamespace('workspace').defaultPath)
      await waitForNextPaint()
      toast.success(t('shell.impersonation.startSuccess'))
    }
    finally {
      authStore.stopSwitchingIdentity()
      stopStarting()
    }
  }

  /** 退出租户用户身份，恢复管理员身份并返回平台首页 */
  async function end() {
    // 1. 忽略重复点击，并用遮罩阻止身份切换期间的页面操作
    if (ending.value) {
      return
    }

    startEnding()
    // 退出时同样要先清空租户界面、再加载平台界面，中间过程也用遮罩盖住
    authStore.startSwitchingIdentity({
      from: getUserDisplayName(authStore.impersonation && {
        realName: authStore.impersonation.targetRealName,
        account: authStore.impersonation.targetAccount,
      }),
      to: authStore.impersonation?.actorRealName,
      message: t('shell.identitySwitch.backToPlatform'),
    })
    try {
      // 2. 结束服务端代入会话，再恢复管理员凭证和平台路由
      if (authStore.isImpersonating) {
        await endServerSession()
      }

      const restored = await restoreAdminAndReturnToPlatform()

      if (!restored) {
        // 管理员原登录凭证丢失，无法恢复身份，只能返回登录页
        authStore.resetSession()
        await replaceTo(ROUTE_PATH.LOGIN)
        toast.warning(t('shell.impersonation.adminTokenMissing'))
        return
      }

      // 3. 等平台页面渲染完成后提示，最后统一撤下遮罩
      await waitForNextPaint()
      toast.success(t('shell.impersonation.endSuccess'))
    }
    finally {
      authStore.stopSwitchingIdentity()
      stopEnding()
    }
  }

  /**
   * 刷新页面后查询仍在使用的身份切换会话
   * 找到后恢复提示条；会话已结束时恢复管理员身份
   */
  async function recover() {
    // 没有管理员原登录凭证、尚未登录或正在恢复时不执行
    if (recovering.value || !authStore.hasImpersonationAdminToken || !authStore.isLoggedIn) {
      return
    }

    startRecovering()
    try {
      const currentSession = await fetchImpersonationCurrent()

      // 姓名可以为空，只按会话是否存在判断代入是否结束
      if (currentSession) {
        authStore.setImpersonationSession(omit(currentSession, ['actorUserId']))
        return
      }

      // 会话已在别处结束或过期，恢复管理员身份
      await restoreAdminAndReturnToPlatform()
      toast.warning(t('shell.impersonation.recoverEnded'))
    }
    catch {
      // 查询失败但本地记录还在时保持当前身份，避免错误退出
      if (!authStore.impersonation) {
        toast.warning(t('shell.impersonation.recoverFailed'))
      }
    }
    finally {
      stopRecovering()
    }
  }

  return {
    session,
    isImpersonating,
    starting,
    ending,
    recovering,
    start,
    end,
    recover,
  }
}

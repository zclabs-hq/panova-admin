import type { LoginDevice } from '@panova/framework/enums'
import type { AppNamespace } from '@panova/framework/router/namespaces'
import type {
  AuthDeptSummary,
  AuthMenuEntry,
  AuthOrgSummary,
  AuthRoleSummary,
  AuthTokenResult,
  AuthUserProfileResult,
  AuthWorkspaceSummary,
  LoginParams,
  LoginResult,
  OAuthIdentityType,
  OAuthLoginParams,
  PasswordSecurityState,
  SelectTenantParams,
} from '@panova/framework/service/api'
import type { IdentitySwitchTarget, LoginCredential, LoginOutcome } from './auth-session'
import { ROUTE_PATH, STORAGE_KEY } from '@panova/framework/constants'
import { ROLE_CODE, WORKSPACE_TYPE } from '@panova/framework/enums'
import { authSessionStorage } from '@panova/framework/lib/auth-session-storage'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import { rememberedRefreshToken } from '@panova/framework/lib/remembered-session'
import { t } from '@panova/framework/locales'
import router, { syncPluginRoutes } from '@panova/framework/router'
import { addAuthRoute, addAuthStaticPages, selectRouteNamespace } from '@panova/framework/router/auth-routing'
import { getNamespace, matchNamespace } from '@panova/framework/router/namespaces'
import { getStaticMenu } from '@panova/framework/router/static-menu'
import { mergeMenuGroups, transformRoutes } from '@panova/framework/router/transform'
import {
  fetchCurrentUserContext,
  fetchDictItemAll,
  fetchImpersonationEnd,
  fetchLogin,
  fetchLogout,
  fetchOAuthLogin,
  fetchSelectTenant,
  fetchSwitchTenant,
} from '@panova/framework/service/api'
import { bumpAuthRequestRevision, peekAuthRequestRevision } from '@panova/framework/service/auth-request-revision'
import { queryClient } from '@panova/framework/service/query-client'
import { registerSessionTerminationCallback } from '@panova/framework/service/request'
import { BizError } from '@panova/framework/service/request-error'
import { registerRefreshedCredentialsCallback } from '@panova/framework/service/token-refresh'
import { useAppStore } from '@panova/framework/stores/app'
import { useDictStore } from '@panova/framework/stores/dict'
import { useMenuStore } from '@panova/framework/stores/menu'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import { buildMultiTabAuthScope } from '@panova/framework/stores/multi-tab-scope'
import { useSystemSettingStore } from '@panova/framework/stores/system-setting'
import { setEnabledBackendPlugins } from '@panova/kit'
import { loadMenuIcons } from '@panova/ui/lib/icons'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { sha256 } from '@panova/utils/crypto'
import { formatIpRegion } from '@panova/utils/display'
import { CanceledError, isCancel } from 'axios'
import { defineStore } from 'pinia'
import { computed, h, ref, shallowRef } from 'vue'
import { useAuthImpersonation } from './auth-impersonation'
import { authSessionRef, isAdminAccount, resetSessionStores } from './auth-session'

export type { IdentitySwitchTarget, LoginCredential, LoginOutcome } from './auth-session'

/** 管理认证会话、用户权限、菜单和登录后注册的页面路由 */
export const useAuthStore = defineStore('auth', () => {
  let authSessionReloadTimer: Nullable<ReturnType<typeof setTimeout>> = null

  /**
   * 合并跨标签页认证变化通知，再重新初始化当前身份
   */
  const scheduleAuthSessionReload = () => {
    if (authSessionReloadTimer !== null) {
      clearTimeout(authSessionReloadTimer)
    }
    authSessionReloadTimer = setTimeout(() => window.location.reload(), 50)
  }

  /** 与跨标签页存储同步的访问令牌 */
  const token = authSessionRef(STORAGE_KEY.TOKEN, (value, previous) => {
    if (authSessionStorage.isApplyingIdentityReplacement()) {
      return
    }
    bumpAuthRequestRevision()
    if ((value === null) !== (previous === null)) {
      scheduleAuthSessionReload()
    }
  })

  /** 与跨标签页存储同步的刷新令牌 */
  const refreshToken = authSessionRef(STORAGE_KEY.REFRESH_TOKEN, () => {
    if (authSessionStorage.isApplyingIdentityReplacement()) {
      return
    }
    bumpAuthRequestRevision()
  })

  /** 当前代入会话的本地记录 */
  const impersonation = authSessionRef(STORAGE_KEY.IMPERSONATION)

  /** 进入代入前保存的管理员访问令牌 */
  const adminToken = authSessionRef(STORAGE_KEY.ADMIN_TOKEN)

  /** 进入代入前保存的管理员刷新令牌 */
  const adminRefreshToken = authSessionRef(STORAGE_KEY.ADMIN_REFRESH_TOKEN)

  /** 当前登录用户的基础资料 */
  const userProfile = ref<Nullable<AuthUserProfileResult>>(null)

  /** 已完成初始化的登录身份类型 */
  const contextType = ref<Nullable<WORKSPACE_TYPE>>(null)

  /** 当前工作区及租户摘要 */
  const workspace = ref<Nullable<AuthWorkspaceSummary>>(null)

  /** 当前身份的角色编码集合 */
  const rolesCodes = ref<string[]>([])

  /** 当前身份的角色展示摘要 */
  const rolesSummary = ref<AuthRoleSummary[]>([])

  /** 当前身份可用的按钮权限标识 */
  const permissions = ref<string[]>([])

  /** 当前用户所属部门；用户不能自行设置主部门，保存在 store 中供个人中心只读显示 */
  const depts = ref<AuthDeptSummary[]>([])

  /** 当前用户所属组织，单据操作日志等处据此把组织 ID 显示成名称 */
  const orgs = ref<AuthOrgSummary[]>([])

  /** 密码安全状态，布局层据此处理过期强制改密和临期提醒 */
  const passwordSecurity = ref<Nullable<PasswordSecurityState>>(null)

  /** 认证初始化完成状态及其控制入口 */
  const {
    state: isInitialized,
    setTrue: markInitialized,
    setFalse: resetInitialized,
  } = useBoolean()

  /** 登录提交状态及其控制入口 */
  const {
    state: isLoginLoading,
    setTrue: startLoginLoading,
    setFalse: stopLoginLoading,
  } = useBoolean()

  /** 租户切换状态及其控制入口 */
  const {
    state: isSwitchingTenant,
    setTrue: startSwitchingTenant,
    setFalse: stopSwitchingTenant,
  } = useBoolean()

  /** 是否正在切换身份；为 true 时显示整页遮罩，盖住旧菜单已清空、新工作区还没渲染好的中间画面 */
  const {
    state: isSwitchingIdentity,
    setTrue: markSwitchingIdentity,
    setFalse: stopSwitchingIdentity,
  } = useBoolean()

  /** 遮罩上展示的切换起点和终点；遮罩关闭时保留，淡出过程中文案不会跳回默认值 */
  const identitySwitchTarget = shallowRef<Nullable<IdentitySwitchTarget>>(null)

  /**
   * 页面出口是否暂停渲染；身份切换开始时卸载旧页面，旧页面的查询随之停止，不会带着新令牌重新请求
   * 进入新身份的页面后由路由 afterEach 恢复
   */
  const {
    state: isPageOutletSuspended,
    setTrue: suspendPageOutlet,
    setFalse: resumePageOutlet,
  } = useBoolean()

  /**
   * 打开身份切换遮罩
   *
   * @param target 切换起点、终点和说明；不传时只显示默认说明
   */
  function startSwitchingIdentity(target?: IdentitySwitchTarget) {
    identitySwitchTarget.value = target ?? null
    markSwitchingIdentity()
  }

  let initAuthTaskId = 0
  let switchGeneration = 0
  let initAuthInFlight: { token: string, taskId: number, promise: Promise<void> } | null = null

  /** 使正在进行的 initAuth 结果失效，避免登录、切租户、代入或退出后写入旧数据 */
  function invalidateInitAuth() {
    initAuthTaskId += 1
    initAuthInFlight = null
  }

  /** 卸载旧页面并更新身份版本，使旧请求和初始化结果失效，避免使用新凭证发起旧页面查询 */
  function beginIdentityTransition() {
    suspendPageOutlet()
    bumpAuthRequestRevision()
    invalidateInitAuth()
    switchGeneration += 1
    resetInitialized()
  }

  // 其他标签页替换了身份：先盖上遮罩挡住旧页面的操作，随后整页刷新
  authSessionStorage.subscribeIdentityFreeze(() => {
    startSwitchingIdentity({
      message: t('shell.identitySwitch.otherTab'),
    })
    beginIdentityTransition()
  })
  authSessionStorage.subscribeIdentityApplied(() => {
    scheduleAuthSessionReload()
  })

  // 保存各个动态路由的移除函数；它只在当前模块内部使用，不需要 Vue 跟踪变化
  let dynamicRouteRemovers: Array<() => void> = []

  /** 是否已建立登录态（持有访问凭证） */
  const isLoggedIn = computed(() => !!token.value)

  /** 当前登录身份对应的后台分区（平台后台或租户工作区） */
  const activeNamespace = computed(() => matchNamespace(contextType.value))

  /** 当前是否处于租户工作区（而非平台后台）；供按入口分流的页面统一判断 */
  const isTenantWorkspace = computed(() => contextType.value === WORKSPACE_TYPE.TENANT)

  /** 当前是否处于平台后台；平台超管代入租户后按 TENANT 计，与租户工作区互斥 */
  const isPlatformWorkspace = computed(() => contextType.value === WORKSPACE_TYPE.PLATFORM)

  /** 是否为平台管理员，直接根据后端返回的角色编码判断 */
  const isPlatformAdmin = computed(() => rolesCodes.value.includes(ROLE_CODE.PLATFORM_ADMIN))

  /** 当前登录账号是否为 `admin` */
  const isCurrentAdmin = computed(() => isAdminAccount(userProfile.value?.account))

  /** 密码已过期：布局层据此弹出不可关闭的强制改密弹窗 */
  const mustChangePassword = computed(() => passwordSecurity.value?.expired === true)

  /** 移除登录后按权限动态注册的全部页面路由 */
  function removeDynamicRoutes() {
    // 移除登录后添加的所有页面路由
    dynamicRouteRemovers.forEach(remove => remove())
    dynamicRouteRemovers = []
  }

  /** 清空当前用户的身份和权限信息；暂不删除凭证，切换身份后还要重新请求上下文 */
  function clearUserContextState() {
    userProfile.value = null
    contextType.value = null
    workspace.value = null
    rolesCodes.value = []
    rolesSummary.value = []
    permissions.value = []
    depts.value = []
    orgs.value = []
    passwordSecurity.value = null
    setEnabledBackendPlugins(null)
    syncPluginRoutes(router)
    resetInitialized()
  }

  /** 密码修改成功后清除过期状态，解除布局层的强制改密拦截 */
  function clearPasswordExpiry() {
    passwordSecurity.value = null
  }

  /** 切换凭证前后清空旧身份留下的菜单、路由、标签页和查询缓存 */
  function prepareAuthReload() {
    removeDynamicRoutes()
    clearUserContextState()
    resetSessionStores()
    queryClient.clear()
  }

  /**
   * 正式登录清运行态，但保留可恢复的标签快照
   * 新上下文按用户、工作区类型和租户决定是否恢复标签，不能直接调用 resetTabs 清空记录
   */
  function prepareFormalLoginReload() {
    removeDynamicRoutes()
    clearUserContextState()
    resetSessionStores('suspend')
    queryClient.clear()
  }

  /** 代入会话的暂存与恢复逻辑 */
  const impersonationState = useAuthImpersonation({
    token,
    refreshToken,
    impersonation,
    adminToken,
    adminRefreshToken,
    beginIdentityTransition,
    prepareAuthReload,
  })

  const {
    hasImpersonationAdminToken,
    isImpersonating,
    clearImpersonationState,
    enterImpersonation,
    restoreAdminSession,
    setImpersonationSession,
  } = impersonationState

  /**
   * 判断是否拥有按钮权限；传入多个权限编码时，拥有任意一个即可
   *
   * @param code 权限编码或编码数组
   * @returns 是否拥有按钮权限
   */
  function hasPerm(code: string | string[]): boolean {
    const list = Array.isArray(code)
      ? code
      : [code]

    if (list.length === 0) {
      return true
    }
    return list.some(c => permissions.value.includes(c))
  }

  /**
   * 按登录接口的返回进入下一步：多租户成员和未绑定的扫码账号先交给上层处理，其余直接建立正式会话
   *
   * @param res 登录接口的返回
   * @param rememberMe 是否记住登录
   * @returns 登录结果
   */
  async function applyLoginResult(res: LoginResult, rememberMe: boolean): Promise<LoginOutcome> {
    // 选定租户或完成绑定前都不替换正式会话
    if (res.requireTenantSelection) {
      return { status: 'tenant-selection', preAuthToken: res.preAuthToken, tenantOptions: res.tenantOptions }
    }
    if (res.requireBinding) {
      return {
        status: 'binding',
        bindToken: res.bindToken,
        identityType: res.bindIdentityType,
        displayName: res.bindDisplayName,
      }
    }
    await establishFormalSession(res, rememberMe)
    return { status: 'authenticated' }
  }

  /**
   * 校验登录凭据，单租户或平台用户直接进入，多租户成员继续选择租户
   *
   * @param credential 登录方式和对应的凭据
   * @param verification 人机验证结果：登录安全校验数据（未开启登录人机验证时为空）和行为验证码通行令牌（需要验证码时才有）
   * @param rememberMe 是否记住登录；勾选后刷新令牌另存一份到 localStorage
   * @param bindToken 扫码账号的待绑定令牌；凭据校验通过后后端完成绑定
   * @param loginDevice 发起登录的端类型
   * @returns 直接登录成功，或需要继续选择租户
   */
  async function login(
    credential: LoginCredential,
    verification: Pick<LoginParams, 'powPayload' | 'captchaToken'> = {},
    rememberMe = false,
    bindToken?: string,
    loginDevice: LoginDevice = 'WEB',
  ): Promise<LoginOutcome> {
    startLoginLoading()
    try {
      // 1. 账号登录先对账号与密码去首尾空格并计算密码摘要，验证码登录同步去首尾空格；同时带上本次人机验证结果、“记住我”勾选和待绑定令牌
      const account = credential.account.trim()

      const secret: Pick<LoginParams, 'password' | 'code'> = credential.identityType === 'ACCOUNT'
        ? {
            password: await sha256(credential.password.trim()),
          }
        : {
            code: credential.code.trim(),
          }

      const res = await fetchLogin({
        identityType: credential.identityType,
        account,
        ...secret,
        ...verification,
        rememberMe,
        bindToken,
        loginDevice,
      })

      // 2. 取得正式凭证后替换身份，加载用户权限和菜单；多租户成员先返回候选
      return await applyLoginResult(res, rememberMe)
    }
    finally {
      stopLoginLoading()
    }
  }

  /**
   * 扫码登录：用平台回调带回的授权码登录
   * 平台账号已绑定时与密码登录一样直接进入或选择租户，未绑定时返回待绑定令牌
   *
   * @param identityType 扫码平台
   * @param params 授权码、state 和“记住我”勾选
   * @returns 登录结果
   */
  async function oauthLogin(identityType: OAuthIdentityType, params: OAuthLoginParams): Promise<LoginOutcome> {
    startLoginLoading()
    try {
      return await applyLoginResult(await fetchOAuthLogin(identityType, params), params.rememberMe === true)
    }
    finally {
      stopLoginLoading()
    }
  }

  /**
   * 登录第二步：多租户成员选定租户后签发正式令牌并加载上下文
   *
   * @param params 登录第一步返回的临时凭证、用户选中的租户和“记住我”勾选
   */
  async function completeTenantLogin(params: SelectTenantParams) {
    startLoginLoading()
    try {
      const res = await fetchSelectTenant(params)

      await establishFormalSession(res, params.rememberMe === true)
    }
    finally {
      stopLoginLoading()
    }
  }

  /**
   * 正式登录后更新凭证，重新加载当前身份的权限、菜单和可恢复的标签页
   *
   * @param result 正式登录返回的令牌和上次登录记录
   * @param rememberMe 是否记住登录；不记住时清除上一个身份留下的记录
   */
  async function establishFormalSession(result: AuthTokenResult, rememberMe: boolean) {
    const { accessToken, refreshToken: nextRefreshToken, previousLogin } = result

    // 1. 标记旧请求和初始化任务已过期，防止旧页面更新新会话
    beginIdentityTransition()

    // 2. 按记住登录的选择更新刷新令牌，两枚令牌都更新后再通知其他标签页
    if (rememberMe) {
      rememberedRefreshToken.set(nextRefreshToken)
    }
    else {
      rememberedRefreshToken.clear()
    }
    authSessionStorage.runSilent(() => {
      clearImpersonationState()
      token.value = accessToken
      refreshToken.value = nextRefreshToken
    })

    // 3. 重置旧会话的页面状态，通知其他标签页并初始化新身份
    prepareFormalLoginReload()
    authSessionStorage.notifyIdentityReplaced()
    await initAuth()

    // 4. 登录完成后显示上次成功登录的信息，省略没有取到的字段
    const description = previousLogin && (() => {
      const fields = [
        {
          label: t('auth.previousLoginIp'),
          value: previousLogin.loginIp?.trim(),
        },
        {
          label: t('auth.previousLoginRegion'),
          value: formatIpRegion(previousLogin.loginRegion),
        },
        {
          label: t('auth.previousLoginTime'),
          value: formatDateTime(previousLogin.loginTime),
        },
      ]

      const separator = t('auth.previousLoginSeparator')

      const rows = fields.flatMap(({ label, value }) => value
        ? [
            h('dt', { class: 'row-between whitespace-nowrap' }, [
              label,
              h('span', { 'aria-hidden': 'true' }, separator),
            ]),
            h('dd', { class: 'wrap-anywhere text-foreground' }, value),
          ]
        : [])

      return h('dl', { class: 'grid grid-cols-[max-content_minmax(0,1fr)] items-start gap-x-tight gap-y-0.5' }, rows)
    })

    toast.success(t('auth.loginSuccess'), {
      position: 'top-right',
      duration: 5000,
      description,
      classes: {
        icon: 'mt-0.5 self-start',
        content: 'min-w-0',
      },
    })
  }

  /**
   * 切换租户后通知其他标签页重载，并清空旧缓存、重新加载上下文
   * 接口失败时保留本地状态，上下文加载失败时整页重载；代入身份不处理
   *
   * @param tenantId 目标租户 ID
   */
  async function switchTenant(tenantId: string) {
    // 1. 代入期间不切换租户，同一次切换也不能重复提交
    if (isImpersonating.value || isSwitchingTenant.value) {
      return
    }

    startSwitchingTenant()
    let generation = switchGeneration
    try {
      const res = await fetchSwitchTenant({ tenantId })

      // 2. 后端切换成功后才替换本地凭证，并使旧任务失效；已记住的会话同步更新 localStorage
      beginIdentityTransition()
      generation = switchGeneration
      rememberedRefreshToken.follow(refreshToken.value, res.refreshToken)
      authSessionStorage.runSilent(() => {
        token.value = res.accessToken
        refreshToken.value = res.refreshToken
      })

      // 3. 清除旧租户状态并广播身份变化，其他标签页先盖上遮罩再重新加载
      // 访问令牌可能不变，因此不能只依赖 TOKEN 的变更通知
      prepareAuthReload()
      authSessionStorage.notifyIdentityReplaced()
      try {
        await initAuth()
      }
      catch (error) {
        if (isCancel(error) || generation !== switchGeneration) {
          throw error
        }

        // 4. 新身份初始化失败时整页重载，避免旧权限与新租户会话混用
        window.location.reload()
        throw error
      }
    }
    finally {
      if (generation === switchGeneration) {
        stopSwitchingTenant()
      }
    }
  }

  /** 加载当前身份的上下文、权限、后端启用能力、菜单与路由，并同步系统设置和偏好；字典加载失败不阻止进入 */
  async function initAuth() {
    // 1. 同一访问令牌和任务编号下，复用尚未结束的初始化
    const tokenAtStart = token.value ?? ''

    if (initAuthInFlight && initAuthInFlight.token === tokenAtStart && initAuthInFlight.taskId === initAuthTaskId) {
      return initAuthInFlight.promise
    }

    // 2. 固定本次任务编号和登录状态版本号，后续写入据此判断结果是否仍有效
    const expected = {
      taskId: initAuthTaskId,
      revision: peekAuthRequestRevision(),
    }

    const promise = runInitAuth(expected)

    initAuthInFlight = { token: tokenAtStart, taskId: expected.taskId, promise }
    try {
      await promise
    }
    finally {
      // 3. 只清理本次任务的引用，不能覆盖后来开始的初始化
      if (initAuthInFlight?.promise === promise) {
        initAuthInFlight = null
      }
    }
  }

  /**
   * 按当前工作区和菜单列表更新动态路由与侧栏菜单分组
   *
   * @param namespace 目标路由命名空间
   * @param menus 后端授权菜单树
   * @param beforeReplace 替换路由前的有效性校验回调
   */
  function applyAuthMenus(namespace: AppNamespace, menus: AuthMenuEntry[], beforeReplace?: () => void) {
    const { routes, groups } = transformRoutes(menus, namespace)

    removeDynamicRoutes()
    beforeReplace?.()
    dynamicRouteRemovers = [
      ...routes
        .map(route => addAuthRoute(namespace, route))
        .filter((remove): remove is () => void => typeof remove === 'function'),
      ...addAuthStaticPages(namespace),
    ]

    const staticMenu = getStaticMenu(namespace)

    useMenuStore().setMenuGroups(
      staticMenu.groups.length > 0
        ? mergeMenuGroups([
            ...groups,
            ...staticMenu.groups,
          ])
        : groups,
    )
  }

  /**
   * 在同一登录状态版本号下加载用户与权限，并注册对应菜单路由
   *
   * @param expected 本轮初始化发起时捕获的归属信息
   * @param expected.taskId 初始化任务的唯一编号
   * @param expected.revision 登录状态版本号，变化后旧结果作废
   */
  async function runInitAuth(expected: { taskId: number, revision: number }) {
    /**
     * 身份或初始化任务已变化时终止旧认证结果的后续应用
     */
    const ensureCurrent = () => {
      if (initAuthTaskId !== expected.taskId || peekAuthRequestRevision() !== expected.revision) {
        throw new CanceledError()
      }
    }

    // 1. 并行查询字典和用户上下文，只有普通字典错误可以忽略
    // 字典接口从令牌识别租户，无需等待上下文返回；文字按 extra 和当前语言查找
    const dictOptionsPromise = fetchDictItemAll().then(
      options => options ?? {},
      (error: unknown) => {
        if (isCancel(error)) {
          throw error
        }
        return null
      },
    )

    void dictOptionsPromise.catch(() => undefined)

    const [context] = await Promise.all([
      fetchCurrentUserContext(),
      loadMenuIcons(),
    ])

    ensureCurrent()
    if (!context.capabilities)
      throw new BizError(t('http.responseInvalid'), 0, { retryable: true })

    // 2. 写入当前身份的权限、系统设置和个人偏好
    userProfile.value = context.user
    rolesSummary.value = context.roles ?? []
    rolesCodes.value = rolesSummary.value.map(item => item.code)
    permissions.value = context.permissions ?? []
    depts.value = context.depts ?? []
    orgs.value = context.orgs ?? []

    // 运行时系统设置随上下文一并下发，直接写入公共设置 store，无需登录后再单独请求
    useSystemSettingStore().setSettings(context.settings ?? null)

    // 密码安全状态包含在登录上下文中，布局层据此处理强制改密
    // 后端未返回时无需处理
    passwordSecurity.value = context.passwordSecurity ?? null

    // 登录上下文包含个人生效偏好时以后端为准
    // 未包含时保留本地值，也不向后端同步
    if (context.preferences)
      useAppStore().applyServerPreferences(context.preferences)

    const matchedNamespace = matchNamespace(context.contextType)

    // 后台分区只按后端返回的身份类型决定，取值无法识别时按响应数据有误中止初始化，不根据角色另行推断
    if (!matchedNamespace) {
      throw new BizError(t('http.responseInvalid'), 0)
    }
    contextType.value = context.contextType
    workspace.value = context.workspace ?? null

    // 3. 按当前工作区转换菜单，替换动态路由并补充该身份可用的固定页面
    const namespace = selectRouteNamespace(matchedNamespace)

    // 4. 等待字典结果，写入前再次确认身份；旧请求不得将当前身份标记为已初始化
    const dictOptions = await dictOptionsPromise

    ensureCurrent()
    if (dictOptions != null) {
      useDictStore().replace(dictOptions)
    }

    // 菜单和插件能力来自同一次登录响应，路由登记完成后立即按最终结果清理旧页签
    setEnabledBackendPlugins([
      ...context.capabilities.modules,
      ...context.capabilities.plugins,
    ])
    syncPluginRoutes(router)
    applyAuthMenus(namespace, context.menus ?? [], ensureCurrent)

    // 5. 按新身份恢复可访问的标签页，全部就绪后开放业务请求
    // 用户、工作区类型或租户不同则清空；相同时只恢复仍存在的路由
    const accessibleNames = new Set(router.getRoutes()
      .filter(route => !route.meta.permission || hasPerm(route.meta.permission))
      .map(route => route.name))

    useMultiTabStore().reconcileTabsForAuth({
      scope: buildMultiTabAuthScope({
        userId: context.user.id,
        contextType: context.contextType,
        tenantId: context.workspace?.tenant?.id ?? null,
      }),
      pathPrefix: namespace.prefix,
      hasRoute: name => accessibleNames.has(name),
    })

    // 用户权限、菜单和路由已经准备完成
    markInitialized()
  }

  /** 清空会话状态；先清除记住的刷新令牌，其他标签页收到退出通知后不会再用它恢复 */
  function clearSessionState() {
    rememberedRefreshToken.clear()
    token.value = null
    refreshToken.value = null
    clearUserContextState()
    clearImpersonationState()
  }

  /** 重置会话并清空查询缓存，保留同一身份可恢复的标签快照 */
  function resetSession() {
    beginIdentityTransition()
    try {
      removeDynamicRoutes()
    }
    finally {
      clearSessionState()
      resetSessionStores('suspend')
      queryClient.clear()
    }
  }

  /**
   * 会话被强制下线或凭证过期时的清理回调；代入身份下恢复管理员并回到平台首页，否则跳转登录页
   *
   * @param message 结束原因文案，用于登录页的错误提示
   */
  async function terminateSession(message: string) {
    // 代入结束后先恢复管理员身份，避免清理登录态时删除管理员凭证
    if (isImpersonating.value && restoreAdminSession()) {
      await router.replace(getNamespace('platform').defaultPath)
      toast.warning(t('shell.impersonation.sessionEnded'), { id: 'auth-terminal' })
      return
    }

    authSessionStorage.remove(STORAGE_KEY.TOKEN, STORAGE_KEY.REFRESH_TOKEN)
    resetSession()
    await router.replace(ROUTE_PATH.LOGIN)
    toast.error(message, { id: 'auth-terminal' })
  }

  /** 注销当前登录并清理浏览器凭证，代入中先恢复管理员身份，跳转由调用方决定 */
  async function logout() {
    if (adminToken.value) {
      await fetchImpersonationEnd().catch(() => {})
      restoreAdminSession()
    }

    if (token.value) {
      try {
        await fetchLogout(refreshToken.value)
      }
      catch {
        // 后端注销失败时仍要清理浏览器中的登录数据
      }
    }

    resetSession()
  }

  /**
   * 更新当前用户资料，同时保留不可修改的账号和用户 ID
   *
   * @param payload 用户刚提交的个人资料
   */
  function patchUserProfile(payload: Partial<AuthUserProfileResult>) {
    if (!userProfile.value) {
      return
    }
    userProfile.value = {
      ...userProfile.value,
      ...payload,
      id: userProfile.value.id,
      account: userProfile.value.account,
    }
  }

  // store 随 App 启动即实例化，早于任何接口返回，收尾逻辑在此登记给请求与路由层
  registerSessionTerminationCallback(terminateSession)
  registerRefreshedCredentialsCallback((nextToken, nextRefreshToken) => {
    token.value = nextToken
    refreshToken.value = nextRefreshToken
  })

  return {
    token,
    impersonation,
    userProfile,
    contextType,
    workspace,
    rolesCodes,
    rolesSummary,
    permissions,
    depts,
    orgs,
    passwordSecurity,
    mustChangePassword,
    isLoggedIn,
    hasImpersonationAdminToken,
    isImpersonating,
    activeNamespace,
    isTenantWorkspace,
    isPlatformWorkspace,
    isPlatformAdmin,
    isCurrentAdmin,
    isLoginLoading,
    isSwitchingTenant,
    isSwitchingIdentity,
    identitySwitchTarget,
    startSwitchingIdentity,
    stopSwitchingIdentity,
    isPageOutletSuspended,
    resumePageOutlet,
    isInitialized,
    hasPerm,
    isAdminAccount,
    login,
    oauthLogin,
    completeTenantLogin,
    switchTenant,
    initAuth,
    logout,
    resetSession,
    patchUserProfile,
    clearPasswordExpiry,
    enterImpersonation,
    restoreAdminSession,
    setImpersonationSession,
  }
})

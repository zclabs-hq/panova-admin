import type { LoginDevice } from '@panova/framework/enums'
import type { AuthTokenResult, AuthUserContextResult, BehaviorCaptchaResult, BehaviorCaptchaVerifyParams, CaptchaPassResult, LoginCodeSendParams, LoginParams, LoginResult, OAuthAuthorizeResult, OAuthIdentityType, OAuthLoginParams, PowChallengeResult, SelectTenantParams, SwitchTenantParams, TenantSwitchOptionResult } from './auth.types'
import type { VerifyCodeSendResult } from './profile.types'
import { http } from '@panova/framework/service/request'

/**
 * 用户登录
 *
 * @param data 登录表单提交的账号、密码等信息
 * @returns 登录结果；多租户账号可能还需要继续选择租户
 */
export function fetchLogin(data: LoginParams) {
  return http.post<LoginResult>('/sys/auth/login', data)
}

/**
 * 获取扫码登录的授权参数；每次调用签发新的一次性 state
 *
 * @param identityType 扫码平台
 * @param loginDevice 发起登录的端类型
 * @returns state 和平台授权页地址
 */
export function fetchOAuthAuthorize(identityType: OAuthIdentityType, loginDevice: LoginDevice = 'WEB') {
  return http.get<OAuthAuthorizeResult>(`/sys/auth/oauth/${identityType}/authorize`, { loginDevice })
}

/**
 * 用平台回调带回的授权码登录
 *
 * @param identityType 扫码平台
 * @param data 授权码、state 和“记住我”勾选
 * @returns 登录结果；平台账号未绑定时返回待绑定令牌
 */
export function fetchOAuthLogin(identityType: OAuthIdentityType, data: OAuthLoginParams) {
  return http.post<LoginResult>(`/sys/auth/oauth/${identityType}/login`, data)
}

/**
 * 发送登录验证码；地址没有绑定账号时也返回成功，但不会收到验证码
 *
 * @param data 登录方式、邮箱或手机号和安全校验数据
 * @returns 掩码地址、重发等待秒数和有效期
 */
export function fetchSendLoginCode(data: LoginCodeSendParams) {
  return http.post<VerifyCodeSendResult>('/sys/auth/login/code/send', data)
}

/**
 * 获取登录前安全校验参数，每次登录前使用新的校验参数
 *
 * @returns 安全校验参数；未开启登录人机验证时为空
 */
export function fetchPowChallenge() {
  return http.get<Nullable<PowChallengeResult>>('/sys/auth/captcha/pow')
}

/**
 * 获取登录行为验证码，登录返回 `CAPTCHA_REQUIRED` 后调用；后端按终端类型从系统设置启用的类型中随机出题
 *
 * @param mobile 是否为触屏设备
 * @returns 验证码图片和 ID；验证码 2 分钟内有效，只能提交一次
 */
export function fetchBehaviorCaptcha(mobile: boolean) {
  return http.get<BehaviorCaptchaResult>('/sys/auth/captcha/behavior', { mobile })
}

/**
 * 提交行为验证码的拖动轨迹或点击记录，通过后换取登录用的通行令牌
 *
 * @param data 验证码 ID、要登录的账号和操作轨迹
 * @returns 一次性通行令牌，只对提交时的账号有效
 */
export function fetchVerifyBehaviorCaptcha(data: BehaviorCaptchaVerifyParams) {
  return http.post<CaptchaPassResult>('/sys/auth/captcha/behavior/verify', data)
}

/**
 * 多租户成员选定租户后签发正式令牌（登录第二步）
 *
 * @param data 用户选中的租户，以及登录第一步取得的临时凭证
 * @returns 进入该租户后正式使用的登录凭证
 */
export function fetchSelectTenant(data: SelectTenantParams) {
  return http.post<AuthTokenResult>('/sys/auth/select-tenant', data)
}

/**
 * 在当前会话中切换租户；访问凭证不变，刷新凭证换新
 *
 * @param data 用户准备切换到的租户
 * @returns 切换租户后更新过的登录凭证
 */
export function fetchSwitchTenant(data: SwitchTenantParams) {
  return http.post<AuthTokenResult>('/sys/auth/switch-tenant', data)
}

/**
 * 查询当前用户可进入的租户列表，含当前所在租户标记
 *
 * @returns 当前账号可以进入的租户选项
 */
export function fetchTenantOptions() {
  return http.get<TenantSwitchOptionResult[]>('/sys/auth/tenant-options')
}

/**
 * 退出登录，同时注销访问令牌及传入的刷新令牌
 *
 * @param refreshToken 登录时保存的刷新凭证；有值时一并作废
 * @returns 退出登录的请求结果
 */
export function fetchLogout(refreshToken?: Nullable<string>) {
  return http.post<null>('/sys/auth/logout', refreshToken
    ? { refreshToken }
    : {})
}

/**
 * 获取当前用户的登录身份与权限信息
 * 包含用户档案、角色、菜单、按钮权限和组织归属
 *
 * @returns 当前用户档案、角色、权限和组织归属
 */
export function fetchCurrentUserContext() {
  return http.get<AuthUserContextResult>('/sys/user/me/context')
}

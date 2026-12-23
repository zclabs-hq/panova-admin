import type { CommonStatus, IDENTITY_TYPE, LoginCaptchaType, LoginDevice, UserGender, WORKSPACE_TYPE } from '@panova/framework/enums'
import type { IdentityType, RuntimeSettingResult, UserPreferenceSettingResult } from './setting.types'
import type { TenantSubscriptionStatusResult } from './tenant-plan.types'

/** 邮箱或手机号：可以用验证码登录，也是个人中心和用户管理里验证、换绑的联系方式 */
export type ContactIdentityType = `${IDENTITY_TYPE.EMAIL | IDENTITY_TYPE.PHONE}`

/** 扫码登录的平台，取值同时用作后端接口路径中的平台段 */
export type OAuthIdentityType = `${IDENTITY_TYPE.WECOM | IDENTITY_TYPE.FEISHU | IDENTITY_TYPE.DINGTALK | IDENTITY_TYPE.WECHAT}`

/**
 * 登录请求参数
 * `identityType` 为 `ACCOUNT` 时 `account` 是账号、提交密码摘要；为邮箱或手机号时 `account` 是地址、提交验证码
 */
export interface LoginParams {
  /** 发起登录的端类型，后续绑定和租户选择沿用此值 */
  loginDevice?: LoginDevice
  /** 登录方式，未传时按账号密码登录 */
  identityType?: IdentityType
  /** 账号 */
  account: string
  /** 密码的 SHA-256 摘要，账号密码登录时必填 */
  password?: string
  /** 6 位验证码，验证码登录时必填 */
  code?: string
  /** 安全校验参数与计算结果编码成的 Base64 字符串；未开启登录人机验证时不传 */
  powPayload?: string
  /** 通过行为验证码后获得的一次性通行令牌；登录返回 `CAPTCHA_REQUIRED` 后才需要 */
  captchaToken?: string
  /** 是否记住登录；平台关闭“记住我”时后端按未勾选处理 */
  rememberMe?: boolean
  /** 扫码账号未绑定时签发的待绑定令牌；凭据校验通过后后端把扫码账号绑定到本账号 */
  bindToken?: string
}

/**
 * 登录前安全校验参数，结构遵循 ALTCHA v2 协议，交给 ALTCHA 组件计算后原样带回
 * 字段均参与签名，前端不能修改；`expiresAt` 为 Unix 秒
 */
export interface PowChallengeResult {
  parameters: {
    algorithm: string
    nonce: string
    salt: string
    cost: number
    keyLength: number
    keyPrefix: string
    keySignature: string
    expiresAt: number
  }
  signature: string
}

/** 登录行为验证码，图片为 Data URL，宽高为原图像素，正确位置仅保存在服务端 */
export interface BehaviorCaptchaResult {
  id: string
  type: LoginCaptchaType
  backgroundImage: string
  /** 滑块或旋转图，点选时为提示图，拼接时为空 */
  templateImage: Nullable<string>
  backgroundImageWidth: number
  backgroundImageHeight: number
  templateImageWidth: number
  templateImageHeight: number
  /** 拼接题被错开的上半图高度 */
  concatTopHeight: Nullable<number>
  /** 点选题需依次点击的字数 */
  clickCount: Nullable<number>
}

/** 行为验证码的一个轨迹点：位移或坐标，以及距开始操作的毫秒数 */
export interface BehaviorCaptchaTrackPoint {
  x: number
  y: number
  t: number
  type: 'DOWN' | 'MOVE' | 'UP' | 'CLICK'
}

/**
 * 操作轨迹，与 tianai 的 ImageCaptchaTrack 一致，坐标使用渲染尺寸，时间单位为毫秒
 * 拖动记录按下位置的相对位移，点选记录图内坐标；旋转宽度使用滑轨可拖动距离
 */
export interface BehaviorCaptchaTrackParams {
  bgImageWidth: number
  bgImageHeight: number
  startTime: number
  stopTime: number
  /** 轨迹点 */
  trackList: BehaviorCaptchaTrackPoint[]
}

/** 提交行为验证码的参数；通过后签发的令牌只对 `account` 有效 */
export interface BehaviorCaptchaVerifyParams {
  id: BehaviorCaptchaResult['id']
  account: LoginParams['account']
  track: BehaviorCaptchaTrackParams
}

/** 通过行为验证码后签发的一次性通行令牌 */
export interface CaptchaPassResult {
  captchaToken: NonNullable<LoginParams['captchaToken']>
}

/** 发送登录验证码的参数 */
export interface LoginCodeSendParams {
  identityType: ContactIdentityType
  /** 填写的邮箱或手机号 */
  target: string
  /** 安全校验数据，每次发送都要新算一份；未开启登录人机验证时不传 */
  powPayload?: string
}

/** 本次正式登录前最近一次成功登录的记录 */
interface PreviousLoginResult {
  loginTime: string
  loginIp?: Nullable<string>
  loginRegion?: string
}

/** 登录成功后签发的正式令牌；`contextType` 标记进入平台后台还是租户后台 */
export interface AuthTokenResult {
  accessToken: string
  refreshToken: string
  contextType?: WORKSPACE_TYPE
  /** 正式登录成功时返回本次登录前的记录 */
  previousLogin?: PreviousLoginResult
}

interface LoginTokenResult extends AuthTokenResult {
  requireTenantSelection?: false
  requireBinding?: false
}

/** 多租户登录的候选租户，tenantId 按字符串处理以保留 Long 精度 */
export interface TenantOption {
  tenantId: string
  tenantName: string
}

/**
 * 多租户成员首登：后端不建立登录态，只返回一次性 `preAuthToken` 和候选租户，
 * 前端引导用户选择后调用 `/sys/auth/select-tenant` 完成登录
 */
interface LoginTenantSelectionResult {
  requireTenantSelection: true
  requireBinding?: false
  preAuthToken: string
  tenantOptions: TenantOption[]
}

/**
 * 扫码的平台账号还没有绑定系统账号：后端不建立登录态，返回 5 分钟内有效的待绑定令牌，
 * 前端引导用户用已有账号登录并携带该令牌，凭据校验通过后完成绑定
 */
interface LoginBindingResult {
  requireTenantSelection?: false
  requireBinding: true
  bindToken: string
  /** 扫码的平台 */
  bindIdentityType: OAuthIdentityType
  /** 平台账号的昵称，平台没有返回时为空 */
  bindDisplayName: Nullable<string>
}

/** 登录结果；普通账号直接返回凭证，多租户成员会先要求选择租户，未绑定的扫码账号要求先绑定已有账号 */
export type LoginResult = LoginTokenResult | LoginTenantSelectionResult | LoginBindingResult

/** 扫码授权参数，`state` 只能使用一次，到期后需要重新获取 */
export interface OAuthAuthorizeResult {
  identityType: OAuthIdentityType
  /** 发起授权前保存，回调时与平台带回的值核对 */
  state: string
  /** 平台授权页地址，已包含 state 和回调地址；嵌入二维码的组件从中读取参数 */
  authorizeUrl: Nullable<string>
  /** 发起授权的端类型 */
  loginDevice: LoginDevice
  /** 移动 SDK 使用的应用标识 */
  appId: Nullable<string>
  /** 移动 SDK 使用的授权范围 */
  scope: Nullable<string>
  /** state 的剩余有效秒数，二维码据此在到期前刷新 */
  expiresInSeconds: number
}

/** 扫码授权的用途：登录页扫码登录，或个人中心绑定第三方账号 */
export type OAuthPurpose = 'LOGIN' | 'BIND'

/**
 * 发起扫码时暂存在 sessionStorage 的授权记录，回调页据此核对 state 并决定后续流程
 * 平台回调会离开当前页面，登录前想去的地址和个人中心的返回地址一并保存
 */
export interface OAuthPendingAuthorization extends Pick<OAuthAuthorizeResult, 'identityType' | 'state' | 'loginDevice'> {
  purpose: OAuthPurpose
  /** 扫码登录时的“记住我”勾选 */
  rememberMe: boolean
  /** 扫码登录成功后回到的地址，没有时进入默认首页 */
  redirect: Nullable<string>
  /** 绑定完成后回到的页面和路由 state，例如个人中心的账号安全 */
  returnTo: Nullable<{ path: string, state: Record<string, string> }>
}

/** 扫码登录提交的授权码 */
export interface OAuthLoginParams {
  /** 发起登录的端类型，后续绑定和租户选择沿用此值 */
  loginDevice?: LoginDevice
  /** 平台回调带回的授权码 */
  code: string
  state: OAuthAuthorizeResult['state']
  rememberMe?: boolean
}

/** 选择租户（登录第二步）请求参数 */
export interface SelectTenantParams {
  /** 发起登录的端类型，后续绑定和租户选择沿用此值 */
  loginDevice?: LoginDevice
  preAuthToken: string
  tenantId: string
  /** 沿用第一步登录时的“记住我”勾选 */
  rememberMe?: boolean
}

/** 会话内切换租户请求参数 */
export interface SwitchTenantParams {
  tenantId: string
}

/** 可切换的租户项；`current` 标记当前会话所在租户，登录候选场景不返回该字段 */
export interface TenantSwitchOptionResult extends TenantOption {
  current?: boolean
}

/** 刷新后返回的新登录凭证 */
export type RefreshTokenResult = Pick<AuthTokenResult, 'accessToken' | 'refreshToken'>

/** 当前用户的简要角色信息，对应 `/sys/user/me/context` 返回的 `roles` */
export interface AuthRoleSummary {
  id: string
  name: string
  code: string
}

/** 当前用户所属组织的简要信息，`primaryFlag` 标记主组织 */
export interface AuthOrgSummary {
  id: string
  name: string
  code: string
  primaryFlag: CommonStatus
}

/** 当前用户所属部门的简要信息，包含主部门和负责人标记 */
export interface AuthDeptSummary {
  id: string
  name: string
  code: string
  orgId: string
  primaryFlag: CommonStatus
  principalFlag: CommonStatus
}

/** 当前用户所属岗位的简要信息；同一岗位关联多个部门时会返回多条 */
export interface AuthPositionSummary {
  id: string
  name: string
  code: string
  deptId: string
  deptName: string
  primaryFlag: CommonStatus
}

/** 当前租户摘要，随登录工作上下文返回 */
export interface AuthTenantSummary {
  id: string
  name: string
  code: string
  /** 当前租户的到期与宽限状态，随登录初始化和工作区切换更新 */
  subscriptionStatus?: TenantSubscriptionStatusResult
}

/** 当前令牌绑定的租户、组织、部门和岗位 */
export interface AuthWorkspaceSummary {
  tenant?: AuthTenantSummary
  currentOrg?: AuthOrgSummary
  currentDept?: AuthDeptSummary
  currentPosition?: AuthPositionSummary
}

/**
 * 登录后返回的菜单节点，只包含页面路由需要的字段
 * 不含创建人、更新时间等记录字段
 */
export interface AuthMenuEntry {
  id: string
  parentId: string
  name: string
  /** 所属前端插件标识；为空表示宿主核心菜单 */
  pluginId?: string
  /** 菜单类型 */
  type: number
  i18nKey?: string
  routeName?: string
  routePath?: string
  component?: string
  icon?: string
  /** 显隐状态 */
  visible?: CommonStatus
  /** 是否缓存 */
  keepAlive?: CommonStatus
  linkUrl?: string
  iframeUrl?: string
  permission?: string
  /** 顶层菜单分组的多语言文案键，只用于顶层菜单 */
  groupLabel?: string
  /** 菜单可用于哪些后台：1 表示平台，2 表示租户；后端会先按当前身份过滤 */
  domains?: number[]
  sort?: number
  /** 启用状态 */
  status?: CommonStatus
  children?: AuthMenuEntry[]
}

/**
 * 当前登录用户的密码安全状态由后端按密码策略和最近改密时间计算
 * 前端只根据该状态提示或强制改密
 */
export interface PasswordSecurityState {
  /** 密码是否已过期：为 true 时前端强制修改后才放行 */
  expired: boolean
  /** 密码是否临近过期：为 true 时提示尽快修改，但不阻断使用 */
  expiring: boolean
  /** 距离密码过期的剩余天数；永不过期或无需提醒时为空，已过期为 0 */
  daysRemaining?: Nullable<number>
}

/** 当前登录用户的基本资料，字段与后端 `SysUserContextVO.Profile` 一一对应，不含密码和记录字段 */
export interface AuthUserProfileResult {
  id: string
  /** 登录账号 */
  account: string
  /** 昵称 */
  nickname?: string
  /** 真实姓名 */
  realName?: string
  /** 邮箱 */
  email?: string
  /** 手机号 */
  phone?: string
  /** 头像地址 */
  avatar?: string
  /** 性别 */
  gender?: UserGender
  /** 账号启停状态 */
  status?: CommonStatus
  /** 最后登录 IP */
  lastLoginIp?: string
  /** 最后登录时间 */
  lastLoginTime?: string
  /** 账号版本号 */
  version: number
}

/** 当前登录身份与权限，角色编码取 roles[].code，主要归属与部门负责人分别看 primaryFlag 和 principalFlag */
export interface AuthUserContextResult {
  /** 仅在当前用户登录初始化时返回，菜单权限和部署能力使用同一次响应 */
  capabilities: { modules: string[], plugins: string[] }
  /** 当前会话所处的域：平台后台还是租户工作区 */
  contextType: WORKSPACE_TYPE
  /** 当前令牌绑定的租户与工作归属；代入和普通租户登录使用同一结构 */
  workspace?: AuthWorkspaceSummary
  /** 登录时需要的用户资料 */
  user: AuthUserProfileResult
  roles: AuthRoleSummary[]
  menus: AuthMenuEntry[]
  permissions: string[]
  orgs: AuthOrgSummary[]
  depts: AuthDeptSummary[]
  positions: AuthPositionSummary[]
  /** 当前会话生效的运行时系统设置（外观、水印、改密规则），随上下文返回；读取失败时前端回退内置默认值 */
  settings?: RuntimeSettingResult
  /**
   * 当前用户生效的界面偏好，按默认、平台、租户、个人字段级合并
   * 读取失败时保留本地值
   */
  preferences?: UserPreferenceSettingResult
  /** 当前登录用户的密码安全状态；仅当前用户上下文返回 */
  passwordSecurity?: PasswordSecurityState
}

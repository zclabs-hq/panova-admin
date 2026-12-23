import type { IDENTITY_TYPE, IpAllowScope, LoginCaptchaType, PluginSettingValues, SETTING_FIELD_ACCESS, SETTING_SCOPE, SettingDefinitionType, SettingGroupType } from '@panova/framework/enums'

/** 字段对租户的开放级别，取值见 {@link SETTING_FIELD_ACCESS} */
export type SettingFieldAccess = SETTING_FIELD_ACCESS

/** 租户视图中字段生效值的来源，取值见 {@link SETTING_SCOPE} */
export type SettingValueSource = SETTING_SCOPE

/** 系统外观设置 */
export interface SystemAppearanceSettingResult {
  systemTitle: string
  copyrightText: string
  showCopyright: boolean
}

/** 页面水印设置 */
export interface WatermarkSettingResult {
  enabled: boolean
  mode: 'visible' | 'blind'
  showName: boolean
  showAccount: boolean
  showTenant: boolean
  showTime: boolean
  timeFormat: 'YYYY-MM-DD' | 'YYYY-MM-DD HH:mm:ss'
}

/** 登录页版权展示结果；文案中的 {year} 由前端替换为当前年份 */
export type SettingCopyrightResult = Pick<SystemAppearanceSettingResult, 'showCopyright' | 'copyrightText'>

/** 登录身份类型，取值见 {@link IDENTITY_TYPE} */
export type IdentityType = `${IDENTITY_TYPE}`

/**
 * 登录页配置，登录前匿名读取
 * `identityTypes` 为已开启的登录身份类型，始终包含 `ACCOUNT`
 */
export interface SettingLoginPageResult {
  copyright: SettingCopyrightResult
  identityTypes: IdentityType[]
  rememberMeEnabled: boolean
}

/** 密码安全策略 */
export interface PasswordSettingResult {
  minLength: number
  requireUppercase: boolean
  requireLowercase: boolean
  requireNumber: boolean
  requireSymbol: boolean
  /** 密码有效期天数；0 表示永不过期 */
  expireDays: number
  /** 密码到期前提前提醒的天数 */
  expireRemindDays: number
  /** 管理员重置密码后，用户下次登录须先修改密码 */
  requireChangeAfterReset: boolean
}

/** 扫码平台登录配置，未填文本返回空串，密钥仅返回掩码，提交掩码或留空时沿用原值 */
export interface OAuthLoginSettingResult {
  /** 是否在登录页显示该平台 */
  enabled: boolean
  /** 平台授权后跳回的前端回调地址 */
  redirectUri: Nullable<string>
  /** 应用标识：企业微信为企业 ID，飞书为 App ID，钉钉为 Client ID */
  appId: Nullable<string>
  /** 企业微信应用的 AgentId，其他平台为 null */
  agentId: Nullable<string>
  /** 应用密钥；读取时为掩码或空串，提交新值时为明文 */
  appSecret: Nullable<string>
}

/** 平台登录身份策略，账号密码始终可用，其他方式按开关及插件状态开放 */
export interface LoginIdentitySettingResult {
  emailLoginEnabled: boolean
  phoneLoginEnabled: boolean
  rememberMeEnabled: boolean
  wecomLogin: OAuthLoginSettingResult
  feishuLogin: OAuthLoginSettingResult
  dingtalkLogin: OAuthLoginSettingResult
  /** 微信网站、App 和小程序分别启用，密钥仅返回掩码 */
  wechatLogin: {
    web: OAuthLoginSettingResult
    mobileApp: OAuthLoginSettingResult
    miniProgram: OAuthLoginSettingResult
  }
  /** 是否开启异地与新设备登录风险预警 */
  unusualLoginAlertEnabled: boolean
}

/**
 * 各登录端的会话数量与刷新令牌有效期，时长单位为分钟，最大在线数 -1 表示不限
 * 浏览器按是否记住登录分别使用 webRetentionMinutes 或 webSessionMinutes
 */
export interface LoginSessionSettingResult {
  webMaxSessions: number
  webRetentionMinutes: number
  webSessionMinutes: number
  mobileAppMaxSessions: number
  mobileAppRetentionMinutes: number
  miniProgramMaxSessions: number
  miniProgramRetentionMinutes: number
  pdaAppMaxSessions: number
  pdaAppRetentionMinutes: number
}

/**
 * 平台登录失败锁定策略，时长单位为分钟
 * 身份启用且密码校验通过时清零失败计数，计数到期也清零
 */
export interface LoginLockSettingResult {
  /** 同一身份的失败计数保留时长，每次密码错误重新计时 */
  failureWindowMinutes: number
  /** 失败次数每满该值的整数倍锁定一次，锁定不清零计数 */
  maxFailures: number
  /** 首次锁定时长，后续逐次翻倍 */
  lockMinutes: number
  /** 最长锁定时长 */
  maxLockMinutes: number
}

/** 平台登录人机验证策略，开启后每次登录均需先完成安全校验 */
export interface LoginCaptchaSettingResult {
  enabled: boolean
  /** 安全校验的计算计数器上限 */
  powMaxNumber: number
  /** 安全校验参数有效期，单位为分钟 */
  powTtlMinutes: number
  /** 账号失败次数达到此值后，还需通过行为验证码 */
  accountCaptchaThreshold: number
  /** IP 失败次数达到此值后，还需通过行为验证码 */
  ipCaptchaThreshold: number
  /** IP 失败计数窗口，从首次失败起算，单位为分钟，到期清零 */
  ipFailureWindowMinutes: number
  /** PC 端随机选题范围 */
  desktopCaptchaTypes: LoginCaptchaType[]
  /** 触屏设备随机选题范围 */
  mobileCaptchaTypes: LoginCaptchaType[]
  /** 行为验证通过后签发的通行令牌有效期，单位为分钟 */
  passTokenTtlMinutes: number
}

/**
 * 平台验证码发送限制，登录、绑定和身份验证共用
 * 每日限额按地址或 IP 分别统计，从各自首次发送起算 24 小时
 */
export interface VerifyCodeSettingResult {
  /** 验证码有效期，单位为分钟 */
  ttlMinutes: number
  /** 同一地址重发间隔，单位为秒 */
  resendSeconds: number
  /** 输错达到此次数后，验证码作废 */
  maxAttempts: number
  /** 同一地址每日发送上限 */
  dailyLimitPerTarget: number
  /** 同一 IP 每日发送上限 */
  dailyLimitPerIp: number
}

/** IP 黑名单中的一条规则 */
export interface IpBlockRuleResult {
  /** 单个 IPv4、IPv6 地址或 CIDR 网段 */
  address: string
  /** 备注，记录拉黑原因 */
  remark: Nullable<string>
}

/** IP 黑名单：名单内的 IP 不能登录、发送登录验证码和进行图形验证，为空表示不限制 */
export interface IpBlockSettingResult {
  rules: IpBlockRuleResult[]
}

/** 平台管理员代入租户用户的令牌有效期，单位为分钟，到期后需重新发起 */
export interface ImpersonationSettingResult {
  tokenTtlMinutes: number
}

/** 表格视图数量及查询规则、嵌套层数、排序和多选值的上限；租户的查看和修改权限由字段访问策略决定 */
export interface TableFilterSettingResult {
  maxViewsPerTable: number
  maxRules: number
  maxDepth: number
  maxSorts: number
  maxMultiValues: number
}

/** 文件上传规则：扩展名白名单、大小上限、分享期限和缩略图开关；租户值覆盖平台值 */
export interface FileUploadSettingResult {
  /** 允许上传的扩展名，小写且不带点 */
  allowedExtensions: string[]
  /** 单个文件大小上限，单位 MiB，取值 1-1024 */
  maxSizeMb: number
  /** 分享链接最长有效天数，取值 1-365 */
  maxShareDays: number
  /** 是否生成图片缩略图 */
  thumbnailEnabled: boolean
  /** 一次打包下载的文件数上限，取值 1-1000，租户只读 */
  zipMaxFiles: number
  /** 一次打包下载的总大小上限，单位 MiB，取值 1-10240，租户只读 */
  zipMaxSizeMb: number
}

/** 消息与邮件设置：系统访问地址、邮件页眉页脚、附件上限和发送明细保留天数；访问地址和页眉页脚租户可覆盖 */
export interface MessageSettingResult {
  /** 系统访问地址，邮件中的“点击查看”按钮由它拼出，空字符串表示不生成按钮 */
  accessUrl: string
  /** 邮件页眉 Logo 的文件 ID，未设置时为空 */
  emailLogoFileId: string | null
  /** 邮件页眉公司名称，为空时使用租户名称 */
  emailCompanyName: string
  /** 邮件页脚文字，例如地址和联系方式 */
  emailFooter: string
  /** 单封邮件附件数量上限，取值 1-20 */
  attachmentMaxCount: number
  /** 单封邮件附件总大小上限，单位 MiB，取值 1-20 */
  attachmentMaxTotalMb: number
  /** 业务通知和手动发送的发送明细保留天数，取值 0-3650，0 表示不清理 */
  deliveryRetentionDays: number
  /** 平台配置的到期前提醒天数，零表示到期当天 */
  tenantExpiryReminderDays: number[]
}

/** 系统监控告警策略；全部字段仅平台维护 */
export interface MonitorAlertSettingResult {
  /** 是否开启系统监控自动告警 */
  enabled: boolean
  /** 系统 CPU 使用率告警阈值百分比，10 到 100 */
  cpuThresholdPercent: number
  /** JVM 堆内存使用率告警阈值百分比，10 到 100 */
  heapThresholdPercent: number
  /** 数据库连接池使用率告警阈值百分比，10 到 100 */
  dbPoolUsageThresholdPercent: number
  /** 磁盘使用率告警阈值百分比，10 到 100 */
  diskUsageThresholdPercent: number
  /** 单周期 HTTP 5xx 错误率告警阈值百分比，1 到 100 */
  errorRateThresholdPercent: number
  /** 判定错误率告警所需的单周期最小请求数 */
  errorRateMinRequests: number
  /** 连续超标次数 */
  consecutiveBreaches: number
  /** 告警冷却分钟数 */
  cooldownMinutes: number
  /** 实例心跳失联判定秒数 */
  instanceOfflineSeconds: number
  /** 恢复后是否发送恢复通知 */
  notifyOnRecovery: boolean
}

/** 通用回收站策略：控制逻辑删除记录在自动物理清理前的保留天数 */
export interface RecycleBinSettingResult {
  /** 保留天数，取值 0-3650，0 表示永久保留不自动清理 */
  retentionDays: number
}

/** 用户偏好设置；与前端 `App.AppSettings` 的结构一致，字段和取值范围与后端一一对应 */
export type UserPreferenceSettingResult = App.AppSettings

/** 当前视图中单个字段的可见性、编辑能力与取值来源 */
export interface SettingFieldStateResult {
  settingKey: SettingDefinitionType
  fieldKey: string
  access: SettingFieldAccess
  visible: boolean
  editable: boolean
  source: SettingValueSource
}

/** 单个设置组的版本信息，提交保存或恢复继承时用于并发校验 */
export interface SettingEditMetaResult {
  /** 当前作用域设置值记录 ID，未覆盖时为空 */
  id: Nullable<string>
  /** 当前作用域设置值记录版本，未覆盖时为空 */
  version: Nullable<number>
  /** 设置定义记录版本 */
  definitionVersion: Nullable<number>
  /** 继承来源（平台）设置值记录 ID，平台视图或独立策略为空 */
  inheritedId: Nullable<string>
  /** 继承来源（平台）设置值记录版本，平台视图或独立策略为空 */
  inheritedVersion: Nullable<number>
}

/** 当前查询身份可见的生效设置与字段访问能力，已按访问级别过滤 */
export interface EffectiveSettingResult {
  /** 仅包含本次装配并且当前工作区可见的插件设置 */
  extensions: Partial<PluginSettingValues>
  systemAppearance: SystemAppearanceSettingResult
  watermark: WatermarkSettingResult
  passwordPolicy: PasswordSettingResult
  loginIdentityPolicy: LoginIdentitySettingResult
  loginSessionPolicy: LoginSessionSettingResult
  loginLockPolicy: LoginLockSettingResult
  loginCaptchaPolicy: LoginCaptchaSettingResult
  verifyCodePolicy: VerifyCodeSettingResult
  ipBlockPolicy: IpBlockSettingResult
  impersonationPolicy: ImpersonationSettingResult
  tableFilterPolicy: TableFilterSettingResult
  /** 列表导入导出任务的工作区上限 */
  excelPolicy: ExcelSettingResult
  fileUploadPolicy: FileUploadSettingResult
  messagePolicy: MessageSettingResult
  recycleBinPolicy: RecycleBinSettingResult
  userPreference: UserPreferenceSettingResult
  monitorAlertPolicy: MonitorAlertSettingResult
  fields: SettingFieldStateResult[]
  ipAllowPolicy: IpAllowSettingResult
  /** 各设置组的版本信息，仅管理接口返回 */
  editMeta?: Record<string, SettingEditMetaResult>
}

/** 改密表单校验规则；只含复杂度约束，密码有效期由后端算好放在密码安全状态中 */
export type PasswordRuleResult = Pick<
  PasswordSettingResult,
  'minLength' | 'requireUppercase' | 'requireLowercase' | 'requireNumber' | 'requireSymbol'
>

/**
 * `me/context` 返回给当前用户的设置，与 SysRuntimeSettingVO 对应
 * 包含外观、水印、密码校验和任务面板天数，后台安全策略由服务端维护
 */
export interface RuntimeSettingResult {
  systemAppearance: SystemAppearanceSettingResult
  watermark: WatermarkSettingResult
  passwordRule?: Nullable<PasswordRuleResult>
  /** 任务面板列出最近多少天创建的已结束任务 */
  taskListDays?: Nullable<number>
  /** 单次导出的单据数上限 */
  maxExportDocuments?: Nullable<number>
}

/** 设置组保存参数 */
export type SettingValueSaveParams = {
  settingKey: SettingDefinitionType
  value: unknown
} & Partial<SettingEditMetaResult>

/** 恢复继承（删除租户覆盖值）参数 */
export type SettingOverrideRemoveParams = {
  settingKey: SettingDefinitionType
} & Partial<Pick<SettingEditMetaResult, 'id' | 'version'>>

/**
 * 一个编辑上下文（平台全局 / 平台代管某租户 / 租户自助）对应的一组设置读写接口
 * 系统设置页面按当前上下文取用一组，不再逐个判断调用哪个函数
 */
export interface SettingContextApi {
  load: () => Promise<EffectiveSettingResult>
  save: (params: SettingValueSaveParams) => Promise<unknown>
  /** 清除某设置组的租户覆盖值，恢复平台默认；平台全局层为 undefined */
  removeOverride?: (params: SettingOverrideRemoveParams) => Promise<unknown>
}

/** 字段访问配置明细 */
export interface SettingFieldAccessResult {
  fieldKey: string
  access: SettingFieldAccess
  /** 访问级别由系统固定，不能调整，例如密码策略统一由平台生效 */
  locked: boolean
}

/** 设置组字段访问配置结果 */
export interface SettingAccessResult {
  settingKey: SettingDefinitionType
  settingGroup: SettingGroupType
  fields: SettingFieldAccessResult[]
  /** 设置定义版本号 */
  version: number
}

/** 单个设置组的字段访问保存内容 */
export type SettingFieldAccessEntryParams = Pick<SettingAccessResult, 'settingKey'> & {
  fieldAccess: Record<string, SettingFieldAccess>
} & Pick<SettingAccessResult, 'version'>

/** 字段访问策略批量保存参数 */
export interface SettingFieldAccessSaveParams {
  settings: SettingFieldAccessEntryParams[]
}

/** 当前工作区的导入导出限制，与 SysExcelSettingVO 对应 */
export interface ExcelSettingResult {
  /** 单次导出的单据数上限，取值 1～50000 */
  maxExportDocuments: number
  /** 每个压缩包的文件数上限，取值 100～5000 */
  zipPartMaxFiles: number
  /** 单个压缩包大小上限（MiB），取值 100～2048 */
  zipPartMaxMb: number
  /** 合并 PDF 页数上限，取值 100～10000 */
  mergedPdfMaxPages: number
  /** 每人可同时执行的同类任务数上限，取值 1～10 */
  maxConcurrent: number
  /** 任务面板显示已结束任务的天数，按创建时间计算，取值 1～365 */
  taskListDays: number
}

/** IP 白名单：开启后仅放行命中规则的客户端 IP，平台与各租户策略相互隔离 */
export interface IpAllowSettingResult {
  enabled: boolean
  scope: IpAllowScope
  rules: IpBlockRuleResult[]
}

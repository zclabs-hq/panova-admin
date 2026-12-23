import type { I18nFn } from '@panova/framework/locales'
import type { AuthDeptSummary, AuthUserProfileResult, ContactIdentityType, CurrentUserProfileUpdateParams, IdentityStatusResult, IdentityType, LoginSessionResult, OAuthIdentityType, SysUserOrgResult, SysUserPositionResult } from '@panova/framework/service/api'
import { IDENTITY_STATUS, IDENTITY_TYPE, isEnabled, isLoginSessionActive, LOGIN_DEVICE, OAUTH_IDENTITY_TYPES, USER_GENDER, WORKSPACE_TYPE } from '@panova/framework/enums'
import { fromNow } from '@panova/framework/lib/dayjs'
import { findPrimary } from '@panova/framework/lib/form'
import { EMPTY_VALUE_PLACEHOLDER, joinDisplayParts } from '@panova/utils/display'
import { getKeys } from '@panova/utils/object'
import { isOneOf } from '@panova/utils/value'
import { z } from 'zod'
import { buildPositionCompositeKey } from '@/views/(shared)/system/user'

/** 个人资料表单的字段结构；邮箱和手机号要验证后绑定，在账号安全里维护 */
export const profileFormSchema = z.object({
  nickname: z.string(),
  realName: z.string(),
  gender: z.enum(USER_GENDER),
})

/** 个人资料表单值 */
export type ProfileFormValues = z.infer<typeof profileFormSchema>

/** 重置资料表单时回填的空昵称和姓名 */
const defaultProfileForm: ProfileFormValues = {
  nickname: '',
  realName: '',
  gender: USER_GENDER.UNKNOWN,
}

/**
 * 提交前把资料表单整理一遍，统一去掉文本字段首尾空格
 *
 * @param value 表单原始值
 * @returns 整理后的新表单值
 */
function normalizeProfileForm(value: ProfileFormValues): ProfileFormValues {
  return {
    nickname: value.nickname.trim(),
    realName: value.realName.trim(),
    gender: value.gender,
  }
}

/**
 * 返回一份空白的资料表单初始值，用于新建或重置表单
 *
 * @returns 空白资料表单值，每次都是新对象
 */
export function createDefaultProfileForm(): ProfileFormValues {
  return { ...defaultProfileForm }
}

/**
 * 取出当前登录用户可以修改的字段，填入资料表单
 *
 * @param user 当前登录用户资料
 * @returns 回显用的表单值，缺失字段补为空值
 */
export function pickProfileForm(user: Nullable<AuthUserProfileResult>): ProfileFormValues {
  return {
    nickname: user?.nickname ?? '',
    realName: user?.realName ?? '',
    gender: user?.gender ?? USER_GENDER.UNKNOWN,
  }
}

/** 资料表单的字段，统计改动时逐项比较 */
const PROFILE_FORM_KEYS = getKeys(profileFormSchema.shape)

/**
 * 统计资料表单与已保存资料不同的字段数
 * 比较前先整理两边的值，单纯增加空格不算改动
 *
 * @param value 表单当前值
 * @param user 编辑前的用户资料，为 null 时所有字段都按有变更计
 * @returns 有变更的字段数
 */
export function countProfileFormChanges(value: ProfileFormValues, user: Nullable<AuthUserProfileResult>): number {
  if (!user)
    return PROFILE_FORM_KEYS.length

  const current = normalizeProfileForm(pickProfileForm(user))

  const next = normalizeProfileForm(value)

  return PROFILE_FORM_KEYS.filter(key => next[key] !== current[key]).length
}

/**
 * 将表单值整理为后端“更新当前用户资料”接口所需的请求参数
 *
 * @param value 表单当前值
 * @param version 读取个人资料时的账号版本号
 * @returns 更新接口的请求参数
 */
export function buildProfileUpdateParams(value: ProfileFormValues, version: number): CurrentUserProfileUpdateParams {
  return {
    ...normalizeProfileForm(value),
    version,
  }
}

/**
 * 获取用户的主组织：优先返回标记为主组织的记录；没有标记时返回第一条
 *
 * @param items 用户的组织归属列表
 * @returns 主组织，列表为空时返回 null
 */
export function findPrimaryOrg(items: SysUserOrgResult[]): Nullable<SysUserOrgResult> {
  return findPrimary(items)
}

/**
 * 取用户的主部门：优先返回被标记为主属的一条；若都未标记则取第一条
 *
 * @param items 用户的部门归属列表
 * @returns 主部门，列表为空时返回 null
 */
export function findPrimaryDept(items: AuthDeptSummary[]): Nullable<AuthDeptSummary> {
  return findPrimary(items)
}

/**
 * 岗位列表项的稳定 key（同一岗位跨部门会出现多行）
 *
 * @param item 岗位归属行
 * @returns 岗位 id 与部门 id 组合出的稳定 key
 */
export function getPositionRowKey(item: SysUserPositionResult): string {
  return buildPositionCompositeKey(item.positionId, item.deptId)
}

/**
 * 取部门展示名：部门名为空时退回展示部门 ID
 *
 * @param item 携带部门信息的行
 * @returns 部门展示名
 */
export function getDeptName(item: Pick<SysUserPositionResult, 'deptId' | 'deptName'>): string {
  return item.deptName && item.deptName.length > 0
    ? item.deptName
    : item.deptId
}

/**
 * 按部门 ID 分组岗位列表，保持原始顺序
 *
 * @param items 用户的岗位归属列表
 * @returns 按部门聚合后的岗位分组
 */
export function groupPositionsByDept(items: SysUserPositionResult[]): Array<{
  deptId: string
  deptName: string
  positions: SysUserPositionResult[]
}> {
  const groups: Array<{
    deptId: string
    deptName: string
    positions: SysUserPositionResult[]
  }> = []

  const indexByDept = new Map<string, number>()

  for (const item of items) {
    const existingIndex = indexByDept.get(item.deptId)

    if (existingIndex != null) {
      groups[existingIndex]!.positions.push(item)
      continue
    }

    indexByDept.set(item.deptId, groups.length)
    groups.push({
      deptId: item.deptId,
      deptName: getDeptName(item),
      positions: [item],
    })
  }

  return groups
}

/**
 * 汇总各部门主岗位，用于横幅等只读展示
 *
 * @param items 用户的岗位归属列表
 * @returns 「部门 · 岗位」用 / 连接的汇总文案，没有主岗位时为占位符
 */
export function formatPrimaryPositionsSummary(items: SysUserPositionResult[]): string {
  const primaries = items.filter(item => isEnabled(item.primaryFlag))

  if (primaries.length === 0)
    return EMPTY_VALUE_PLACEHOLDER

  return primaries
    .map(item => joinDisplayParts([
      getDeptName(item),
      getPositionName(item),
    ]))
    .join(' / ')
}

/**
 * 取组织展示名：组织名为空时退回展示组织 ID
 *
 * @param item 组织归属行
 * @returns 组织展示名
 */
export function getOrgName(item: SysUserOrgResult): string {
  return item.orgName && item.orgName.length > 0
    ? item.orgName
    : item.orgId
}

/**
 * 取岗位展示名：岗位名为空时退回展示岗位 ID
 *
 * @param item 岗位归属行
 * @returns 岗位展示名
 */
export function getPositionName(item: SysUserPositionResult): string {
  return item.positionName && item.positionName.length > 0
    ? item.positionName
    : item.positionId
}

/** 从 User-Agent 提取出的浏览器与系统摘要 */
interface ParsedUserAgentSummary {
  browser: string
  browserLabel: string
  os: string
  osLabel: string
}

/**
 * 提取 User-Agent 中的版本号片段
 *
 * @param raw 原始 User-Agent
 * @param pattern 包含单个版本号捕获组的正则
 * @returns 匹配到的版本号，未命中时为空字符串
 */
function matchUaVersion(raw: string, pattern: RegExp): string {
  return raw.match(pattern)?.[1] ?? ''
}

/**
 * 拼接客户端或系统名称与版本号，缺少版本号时只保留名称
 *
 * @param name 客户端或操作系统名称
 * @param version 版本号，允许为空
 * @returns 展示用的名称或“名称 版本号”
 */
function formatUaPartLabel(name: string, version: string): string {
  return version.length > 0
    ? `${name} ${version}`
    : name
}

/**
 * 从 Android User-Agent 中提取设备型号，跳过 UA Reduction 占位符与架构词
 *
 * @param raw 原始 User-Agent
 * @returns 设备型号；无法识别或属于占位符时为空字符串
 */
function extractAndroidModel(raw: string): string {
  const paren = raw.match(/\(([^)]*Android[^)]*)\)/i)?.[1]

  if (!paren) {
    return ''
  }

  const parts = paren.split(';').map(part => part.trim())

  const androidIndex = parts.findIndex(part => /^Android\b/i.test(part))

  const rawModel = androidIndex >= 0
    ? (parts[androidIndex + 1] ?? '')
    : ''

  const candidate = rawModel.replace(/\s+Build\/\S+$/i, '').trim()

  if (candidate.length === 0) {
    return ''
  }
  if (/^(?:K|U|wv|Mobile|Tablet|Linux|x86_64|aarch64|arm64)$/i.test(candidate)) {
    return ''
  }
  return candidate
}

/**
 * 从 User-Agent 解析浏览器/宿主名称及可用版本
 *
 * @param raw 原始 User-Agent
 * @returns 基础名称与带版本号的展示名称
 */
function parseBrowserFromUserAgent(raw: string): Pick<ParsedUserAgentSummary, 'browser' | 'browserLabel'> {
  // 顺序敏感：企业微信、微信、钉钉、飞书、Edge 和 Opera 的 UA 常包含 Chrome 或 Safari 标记
  if (/wxwork/i.test(raw)) {
    return {
      browser: 'WeCom',
      browserLabel: formatUaPartLabel('WeCom', matchUaVersion(raw, /wxwork\/(\d+(?:\.\d+)?)/i)),
    }
  }
  if (/MicroMessenger/i.test(raw)) {
    return {
      browser: 'WeChat',
      browserLabel: formatUaPartLabel('WeChat', matchUaVersion(raw, /MicroMessenger\/(\d+(?:\.\d+)?)/i)),
    }
  }
  if (/DingTalk/i.test(raw)) {
    return {
      browser: 'DingTalk',
      browserLabel: formatUaPartLabel('DingTalk', matchUaVersion(raw, /DingTalk\/(\d+(?:\.\d+)?)/i)),
    }
  }
  if (/Lark|Feishu/i.test(raw)) {
    return {
      browser: 'Feishu',
      browserLabel: formatUaPartLabel('Feishu', matchUaVersion(raw, /(?:Lark|Feishu)\/(\d+(?:\.\d+)?)/i)),
    }
  }
  if (/Edg(?:e|A|iOS)?\//i.test(raw)) {
    return {
      browser: 'Edge',
      browserLabel: formatUaPartLabel('Edge', matchUaVersion(raw, /Edg(?:e|A|iOS)?\/(\d+)/i)),
    }
  }
  if (/OPR\/|Opera/i.test(raw)) {
    return {
      browser: 'Opera',
      browserLabel: formatUaPartLabel('Opera', matchUaVersion(raw, /(?:OPR|Opera)\/(\d+)/i)),
    }
  }
  if (/(?:Firefox|FxiOS)\//i.test(raw)) {
    return {
      browser: 'Firefox',
      browserLabel: formatUaPartLabel('Firefox', matchUaVersion(raw, /(?:Firefox|FxiOS)\/(\d+)/i)),
    }
  }
  if (/(?:Chrome|CriOS)\//i.test(raw)) {
    return {
      browser: 'Chrome',
      browserLabel: formatUaPartLabel('Chrome', matchUaVersion(raw, /(?:Chrome|CriOS)\/(\d+)/i)),
    }
  }
  if (/Safari\//i.test(raw)) {
    return {
      browser: 'Safari',
      browserLabel: formatUaPartLabel('Safari', matchUaVersion(raw, /Version\/(\d+(?:\.\d+)?)/i)),
    }
  }
  return { browser: '', browserLabel: '' }
}

/**
 * 从 User-Agent 解析操作系统家族、版本、架构或可用设备型号
 *
 * @param raw 原始 User-Agent
 * @returns 基础系统类型与展示用的详细系统标签
 */
function parseOsFromUserAgent(raw: string): Pick<ParsedUserAgentSummary, 'os' | 'osLabel'> {
  if (/(?:^|[^a-z])(?:iPhone|iPad|iPod)(?:[^a-z]|$)/i.test(raw)) {
    const osName = /iPad/i.test(raw)
      ? 'iPadOS'
      : 'iOS'

    const versionMatch = raw.match(/OS (\d+)[._](\d+)/i)

    const version = versionMatch
      ? `${versionMatch[1]}.${versionMatch[2]}`
      : ''

    return {
      os: 'iOS',
      osLabel: formatUaPartLabel(osName, version),
    }
  }
  if (/HarmonyOS/i.test(raw)) {
    return {
      os: 'HarmonyOS',
      osLabel: formatUaPartLabel('HarmonyOS', matchUaVersion(raw, /HarmonyOS(?:\s+|\/)(\d+(?:\.\d+)?)/i)),
    }
  }
  if (/Android/i.test(raw)) {
    const base = formatUaPartLabel('Android', matchUaVersion(raw, /Android\s+(\d+(?:\.\d+)?)/i))

    const model = extractAndroidModel(raw)

    return {
      os: 'Android',
      osLabel: joinDisplayParts([base, model]),
    }
  }
  if (/Windows/i.test(raw)) {
    const ntVersion = matchUaVersion(raw, /Windows NT (\d+\.\d+)/i)

    const winLabelMap: Record<string, string> = {
      '10.0': 'Windows 10/11',
      '6.3': 'Windows 8.1',
      '6.2': 'Windows 8',
      '6.1': 'Windows 7',
    }

    const base = winLabelMap[ntVersion] ?? 'Windows'

    const arch = /ARM64|aarch64/i.test(raw)
      ? 'ARM64'
      : /Win64|x64|WOW64|x86_64|amd64/i.test(raw)
        ? 'x64'
        : ''

    return {
      os: 'Windows',
      osLabel: arch.length > 0
        ? `${base} (${arch})`
        : base,
    }
  }
  if (/Mac OS X|Macintosh/i.test(raw)) {
    return { os: 'macOS', osLabel: 'macOS' }
  }
  if (/Linux/i.test(raw)) {
    const arch = /aarch64|arm64/i.test(raw)
      ? 'ARM64'
      : /x86_64|amd64/i.test(raw)
        ? 'x86_64'
        : ''

    return {
      os: 'Linux',
      osLabel: arch.length > 0
        ? `Linux (${arch})`
        : 'Linux',
    }
  }
  return { os: '', osLabel: '' }
}

/**
 * 解析 User-Agent 中的浏览器、版本、操作系统与架构，未识别时由调用方使用设备类型
 *
 * @param userAgent 登录设备上报的 User-Agent
 * @returns 解析出的浏览器和操作系统摘要；无法识别的字段为空字符串
 */
function parseUserAgentSummary(userAgent: Nullish<string>): ParsedUserAgentSummary {
  const raw = userAgent?.trim() ?? ''

  if (raw.length === 0) {
    return {
      browser: '',
      browserLabel: '',
      os: '',
      osLabel: '',
    }
  }

  return {
    ...parseBrowserFromUserAgent(raw),
    ...parseOsFromUserAgent(raw),
  }
}

/**
 * 设备行主标题：优先按 User-Agent 拼成“浏览器 版本 · 系统 (架构)”，解析不出来时显示设备类型
 *
 * @param session 登录会话，只用到 userAgent 和 loginDevice
 * @param deviceLabel 取设备类型名称的函数，传登录设备字典的 label
 * @returns 例如“Edge 131 · Windows 10/11 (x64)”的设备标题
 */
export function formatProfileSessionTitle(
  session: Pick<LoginSessionResult, 'userAgent' | 'loginDevice'>,
  deviceLabel: (device: LoginSessionResult['loginDevice']) => string,
): string {
  const { browserLabel, osLabel } = parseUserAgentSummary(session.userAgent)

  if (browserLabel.length > 0 || osLabel.length > 0) {
    return joinDisplayParts([browserLabel, osLabel])
  }
  return deviceLabel(session.loginDevice)
}

/** 个人中心登录设备加载骨架屏占位行数 */
export const PROFILE_SESSION_SKELETON_COUNT = 3

/**
 * 整理 IP 归属地文本，去掉竖线分隔符以便展示
 *
 * @param region 后端返回的原始归属地（如“中国|浙江|杭州|电信”）
 * @returns 空格分隔的归属地文案；缺失时为空字符串
 */
export function formatProfileSessionRegion(region: Nullish<string>): string {
  const normalized = region?.trim() ?? ''

  return normalized.length > 0
    ? normalized.split('|').filter(Boolean).join(' ')
    : ''
}

/**
 * 生成设备活跃时间、IP 与归属地的副标题，相对时间随界面语言切换
 *
 * @param session 登录会话，用到 IP、归属地、活跃时间和状态
 * @param t 国际化函数
 * @returns “最后活跃 · IP · 归属地”或“已下线 · 时间”格式的副标题
 */
export function formatProfileSessionMeta(
  session: Pick<LoginSessionResult, 'clientIp' | 'clientRegion' | 'lastActiveAt' | 'createdAt' | 'status'>,
  t: I18nFn,
): string {
  const activeAt = session.lastActiveAt ?? session.createdAt

  const relative = activeAt != null && activeAt.length > 0
    ? fromNow(activeAt)
    : EMPTY_VALUE_PLACEHOLDER

  const ip = session.clientIp?.trim() ?? ''

  const region = formatProfileSessionRegion(session.clientRegion)

  if (isLoginSessionActive(session.status)) {
    const activeLabel = `${t('page.profile.lastActiveLabel')} ${relative}`

    return joinDisplayParts([activeLabel, ip, region])
  }

  return joinDisplayParts([
    t('page.profile.sessionOffline'),
    relative,
  ])
}

/**
 * 格式化会话所在的工作区展示文案，租户会话附带租户编号
 *
 * @param session 登录会话
 * @param workspaceLabel 工作区字典标签函数
 * @returns 平台后台或带租户编号的租户工作区名称
 */
export function formatProfileSessionWorkspace(
  session: Pick<LoginSessionResult, 'contextType' | 'tenantId'>,
  workspaceLabel: (contextType: LoginSessionResult['contextType']) => string,
): string {
  const label = workspaceLabel(session.contextType)

  if (session.contextType === WORKSPACE_TYPE.TENANT && session.tenantId) {
    return `${label} (#${session.tenantId})`
  }
  return label
}

/**
 * 根据 UA 和系统类型选择手机、平板、PDA 或桌面图标
 *
 * @param session 当前登录会话
 * @returns 该设备对应的图标类型
 */
export function getProfileSessionIconKind(
  session: Pick<LoginSessionResult, 'userAgent' | 'loginDevice'>,
): 'mobile' | 'pda' | 'laptop' | 'desktop' {
  if (session.loginDevice === LOGIN_DEVICE.PDA_APP)
    return 'pda'
  if (session.loginDevice === LOGIN_DEVICE.MOBILE_APP || session.loginDevice === LOGIN_DEVICE.MINI_PROGRAM)
    return 'mobile'

  const { os } = parseUserAgentSummary(session.userAgent)

  if (os === 'iOS' || os === 'Android' || os === 'HarmonyOS')
    return 'mobile'
  if (os === 'macOS')
    return 'laptop'
  return 'desktop'
}

/**
 * 取会话用于排序的时间戳：优先最近活跃时间，其次创建时间；没有有效时间时使用 0
 *
 * @param session 当前登录会话
 * @returns 可用于排序的毫秒时间戳；没有有效时间时返回 0
 */
function getSessionActivityTimestamp(session: Pick<LoginSessionResult, 'lastActiveAt' | 'createdAt'>): number {
  const value = session.lastActiveAt ?? session.createdAt

  if (!value)
    return 0

  const timestamp = Date.parse(value)

  return Number.isNaN(timestamp)
    ? 0
    : timestamp
}

/**
 * 排序：本机优先，再按最近活跃
 * 本机会话以后端按当前令牌写入的 `current` 标记为准
 *
 * @param sessions 待排序的会话列表，不会被原地修改
 * @param isCurrent 判断某条会话是否为本机当前登录的回调
 * @returns 本机排在前面、其余按最近活跃时间排列的新数组
 */
export function orderProfileSessions(
  sessions: LoginSessionResult[],
  isCurrent: (session: LoginSessionResult) => boolean,
): LoginSessionResult[] {
  return sessions.toSorted((left, right) => {
    const leftCurrent = isCurrent(left)
      ? 1
      : 0

    const rightCurrent = isCurrent(right)
      ? 1
      : 0

    if (leftCurrent !== rightCurrent)
      return rightCurrent - leftCurrent
    return getSessionActivityTimestamp(right) - getSessionActivityTimestamp(left)
  })
}

/** 个人中心页面标识：左侧导航与右侧页面一一对应，也写入路由 state 供刷新还原 */
export type ProfileSectionKey = 'profile' | 'invitations' | 'approval' | 'security' | 'devices' | 'preferences'

/** 页面内的卡片标识：导航二级项与右侧卡片一一对应，用于滚动高亮和点击定位 */
export type ProfileBlockKey = 'basic' | 'assignment' | 'timeZone' | 'appearance' | 'navigation' | 'layout' | 'topbar'

/** 导航二级项：卡片标识和标题文案 key，标题与卡片标题共用 */
export interface ProfileBlockEntry {
  key: ProfileBlockKey
  labelKey: string
}

/** 个人中心导航单项：页面标识、标题文案 key，以及页面内按顺序排列的卡片 */
export interface ProfileSectionEntry {
  key: ProfileSectionKey
  labelKey: string
  /** 只有一张卡片的页面不列二级项，避免与一级重复 */
  blocks: ProfileBlockEntry[]
}

/** 个人中心的页面，顺序即导航顺序 */
export const PROFILE_SECTIONS: ProfileSectionEntry[] = [
  {
    key: 'profile',
    labelKey: 'page.profile.section.profile',
    blocks: [
      { key: 'basic', labelKey: 'page.profile.baseTitle' },
      { key: 'assignment', labelKey: 'page.profile.assignmentTitle' },
    ],
  },
  { key: 'invitations', labelKey: 'page.profile.section.invitations', blocks: [] },
  { key: 'approval', labelKey: 'page.profile.section.approval', blocks: [] },
  { key: 'security', labelKey: 'page.profile.section.security', blocks: [] },
  { key: 'devices', labelKey: 'page.profile.section.devices', blocks: [] },
  {
    key: 'preferences',
    labelKey: 'page.profile.section.preferences',
    blocks: [
      { key: 'timeZone', labelKey: 'preferences.section.timeZone' },
      { key: 'appearance', labelKey: 'preferences.section.appearance' },
      { key: 'navigation', labelKey: 'preferences.section.navigation' },
      { key: 'layout', labelKey: 'preferences.section.layout' },
      { key: 'topbar', labelKey: 'preferences.section.topbar' },
    ],
  },
]

/**
 * 取页面内按顺序排列的卡片
 *
 * @param key 页面标识
 * @returns 该页面的二级项，没有时为空数组
 */
export function getProfileBlocks(key: ProfileSectionKey): ProfileBlockEntry[] {
  return PROFILE_SECTIONS.find(item => item.key === key)?.blocks ?? []
}

/** 按导航顺序展开的页面标识列表 */
export const PROFILE_SECTION_KEYS: ProfileSectionKey[] = PROFILE_SECTIONS.map(item => item.key)

/**
 * 校验路由 state 里的页面标识
 *
 * @param value 路由 state 中的原始值
 * @returns 合法时返回页面标识，否则返回 null
 */
export function parseProfileSection(value: unknown): Nullable<ProfileSectionKey> {
  return isOneOf(PROFILE_SECTION_KEYS, value)
    ? value
    : null
}

/** 邮箱、手机号的处理顺序 */
export const PROFILE_CONTACT_TYPES: ContactIdentityType[] = [IDENTITY_TYPE.EMAIL, IDENTITY_TYPE.PHONE]

/**
 * 找出某种登录方式的状态
 *
 * @param statuses 后端返回的状态列表
 * @param identityType 登录方式
 * @returns 对应状态，列表里没有时为 undefined
 */
export function findIdentityStatus(statuses: IdentityStatusResult[], identityType: IdentityType): IdentityStatusResult | undefined {
  return statuses.find(item => item.identityType === identityType)
}

/**
 * 列出还要处理的邮箱和手机号：未验证排在未绑定前面；第三方账号是否绑定由用户自己决定，不算待处理
 *
 * @param statuses 后端返回的状态列表
 * @returns 未验证或未绑定的联系方式状态
 */
export function listPendingContacts(statuses: IdentityStatusResult[]): IdentityStatusResult[] {
  return statuses
    .filter(item => isOneOf(PROFILE_CONTACT_TYPES, item.identityType) && item.status !== IDENTITY_STATUS.VERIFIED)
    .toSorted((left, right) => (left.status === IDENTITY_STATUS.UNVERIFIED
      ? 0
      : 1) - (right.status === IDENTITY_STATUS.UNVERIFIED
      ? 0
      : 1))
}

/** 第三方账号的一行：平台和绑定状态 */
export interface ProfileOAuthRow {
  identityType: OAuthIdentityType
  status: IdentityStatusResult
}

/**
 * 列出第三方账号，按登录页的平台顺序
 * 后端只返回已启用或已绑定的平台，停用后已绑定的平台仍会列出，便于解绑
 *
 * @param statuses 后端返回的状态列表
 * @returns 第三方账号行
 */
export function listOAuthRows(statuses: IdentityStatusResult[]): ProfileOAuthRow[] {
  return OAUTH_IDENTITY_TYPES.flatMap((identityType) => {
    const status = statuses.find(item => item.identityType === identityType)

    return status
      ? [
          { identityType, status },
        ]
      : []
  })
}

/**
 * 把秒数格式化为 mm:ss，用于验证身份的剩余时间
 *
 * @param seconds 剩余秒数
 * @returns 两位分钟和两位秒
 */
export function formatCountdown(seconds: number): string {
  const clampedSeconds = Math.max(0, Math.floor(seconds))

  return `${String(Math.floor(clampedSeconds / 60)).padStart(2, '0')}:${String(clampedSeconds % 60).padStart(2, '0')}`
}

/** 签名笔迹的颜色；签名导出为透明底 PNG 后在各种主题下显示，所以不随主题变化 */
export const SIGNATURE_INK_COLOR = 'rgb(30 58 138)'

/** 签名笔迹的粗细 */
export const SIGNATURE_INK_WIDTH = 2.6

/** 导出签名时的最大像素倍率，兼顾清晰度和 512 KB 的大小上限 */
export const SIGNATURE_EXPORT_MAX_SCALE = 2

/** 签写区里的一个采样点，坐标相对签写区左上角 */
export interface SignaturePoint {
  x: number
  y: number
}

/** 一笔签名，由按下到抬起之间的采样点组成 */
export type SignatureStroke = SignaturePoint[]

/** 我的签名的读写权限 */
export const SIGNATURE_PERMISSION = 'sys:user:me:signature'

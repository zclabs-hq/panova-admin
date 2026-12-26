import type { LoginSessionResult, LoginSessionStatusSearchValue } from '@panova/framework/service/api'
import { LOGIN_SESSION_STATUS, WORKSPACE_TYPE } from '@panova/framework/enums'
import { EMPTY_VALUE_PLACEHOLDER, formatIpRegion, getUserDisplayName, joinDisplayParts, toDisplayText } from '@panova/utils/display'
import { isEnumValue } from '@panova/utils/value'

/**
 * 会话归属人显示名：按用户展示名取值，姓名、昵称、账号都为空时显示用户 ID
 *
 * @param row 登录会话行数据
 * @returns 归属人展示名
 */
export function formatLoginSessionOwnerName(row: LoginSessionResult): string {
  return getUserDisplayName(row) || `#${toDisplayText(row.userId)}`
}

/**
 * 客户端来源单行文案：IP 与归属地区同属来源维度，用 · 拼成一行，供列内截断展示
 *
 * @param row 登录会话行数据
 * @returns 「IP · 地区」；地区为空时只返回 IP，IP 也为空时回退占位符
 */
export function formatLoginSessionClient(row: LoginSessionResult): string {
  const ip = row.clientIp?.trim()

  return ip
    ? joinDisplayParts([
        ip,
        formatIpRegion(row.clientRegion),
      ])
    : EMPTY_VALUE_PLACEHOLDER
}

/**
 * 上下文副行：仅租户会话展示租户编号，平台会话返回空串以省去副行
 *
 * @param row 登录会话行数据
 * @returns 租户编号文案；平台会话返回空串
 */
export function formatLoginSessionContextTenant(row: LoginSessionResult): string {
  if (row.contextType === WORKSPACE_TYPE.PLATFORM) {
    return ''
  }
  return toDisplayText(row.tenantId)
}

/**
 * 撤销确认弹窗里的目标描述：归属人 · 设备类型
 *
 * @param row 登录会话行数据
 * @param deviceLabel 设备类型的名称，取自登录设备字典
 * @returns 「归属人 · 设备类型」格式的目标描述
 */
export function formatLoginSessionTarget(row: LoginSessionResult, deviceLabel: string): string {
  return joinDisplayParts([
    formatLoginSessionOwnerName(row),
    deviceLabel,
  ])
}

/**
 * 把状态筛选控件的值收窄为会话状态查询值
 *
 * @param value 状态选择器回传的原始值
 * @returns 已知状态的字符串取值，其他输入视为不限，返回空字符串
 */
export function toLoginSessionStatusSearchValue(value: unknown): LoginSessionStatusSearchValue {
  const text = String(value ?? '')

  const status = Number(text)

  // 空串转数字是 0，会被当成「已撤销」，先排除
  return text !== '' && isEnumValue(LOGIN_SESSION_STATUS, status)
    ? `${status}`
    : ''
}

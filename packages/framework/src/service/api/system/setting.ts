import type { LoginDevice } from '@panova/framework/enums'
import type { SystemFileResult } from './file.types'
import type {
  EffectiveSettingResult,
  SettingAccessResult,
  SettingContextApi,
  SettingFieldAccessSaveParams,
  SettingLoginPageResult,
  SettingValueSaveParams,
} from './setting.types'
import { http } from '@panova/framework/service/request'

/**
 * 按当前上下文保存一个设置组
 *
 * @param path 当前上下文的统一保存地址
 * @returns 绑定该地址的保存函数
 */
function createSettingSaver(path: string) {
  return (params: SettingValueSaveParams) => http.put<string>(path, params)
}

/**
 * 平台全局设置的读写接口：维护所有租户共享的平台默认值
 * 全局默认没有「覆盖值」概念，因此不提供 removeOverride
 */
export const platformSettingApi: SettingContextApi = {
  load: () => http.get<EffectiveSettingResult>('/sys/setting-value/platform'),
  save: createSettingSaver('/sys/setting-value/platform'),
}

/**
 * 平台管理员代管指定租户设置的读写接口
 *
 * @param tenantId 要维护的租户 ID
 * @returns 绑定该租户的一组设置读写接口
 */
export function createTenantSettingApi(tenantId: string): SettingContextApi {
  return {
    load: () => http.get<EffectiveSettingResult>(`/sys/setting-value/tenant/${tenantId}`),
    save: createSettingSaver(`/sys/setting-value/tenant/${tenantId}`),
    removeOverride: data => http.delete<boolean>(`/sys/setting-value/tenant/${tenantId}`, { data }),
  }
}

/**
 * 租户自助设置的读写接口：租户 ID 由后端从当前会话推导，前端不传
 */
export const tenantSelfSettingApi: SettingContextApi = {
  load: () => http.get<EffectiveSettingResult>('/sys/tenant-setting/self'),
  save: createSettingSaver('/sys/tenant-setting/self'),
  removeOverride: data => http.delete<boolean>('/sys/tenant-setting/self', { data }),
}

/**
 * 查询登录页配置（版权、登录方式和“记住我”开关），登录前读取，无需鉴权
 *
 * @param loginDevice 发起登录的端类型
 * @returns 登录页配置
 */
export function fetchLoginPageConfig(loginDevice: LoginDevice = 'WEB') {
  return http.get<SettingLoginPageResult>('/sys/setting-runtime/login-page', { loginDevice })
}

/**
 * 查询设置字段访问策略
 *
 * @returns 各设置组及其字段的访问策略
 */
export function fetchSettingFieldAccessList() {
  return http.get<SettingAccessResult[]>('/sys/setting-definition/field-access')
}

/**
 * 批量保存设置字段访问策略
 *
 * @param data 各设置组字段的访问策略
 * @returns 保存是否成功
 */
export function fetchSettingFieldAccessSave(data: SettingFieldAccessSaveParams) {
  return http.put<boolean>('/sys/setting-definition/field-access', data)
}

/**
 * 上传邮件页眉 Logo，返回的文件 ID 写入消息设置草稿后随设置一起保存
 * @param file PNG、JPEG 或 GIF 图片，不超过 512KB
 */
export function fetchMessageEmailLogoUpload(file: File) {
  const form = new FormData()

  form.append('file', file)
  return http.post<SystemFileResult>('/sys/setting-value/message/email-logo', form, {
    headers: { 'Content-Type': undefined },
  })
}

/**
 * 查询服务端识别的客户端 IP，供管理员保存白名单前核对自己的地址
 * @returns 客户端 IP 地址
 */
export function fetchSettingClientIp() {
  return http.get<Nullable<string>>('/sys/setting-value/client-ip')
}

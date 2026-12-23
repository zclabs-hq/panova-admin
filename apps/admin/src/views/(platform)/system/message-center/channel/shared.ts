import type {
  MessageChannelCreateParams,
  MessageChannelDriverFieldResult,
  MessageChannelDriverResult,
  MessageChannelResult,
  MessageChannelTestParams,
  MessageChannelUpdateParams,
} from '@panova/framework/service/api'
import { compactDriverConfig, createDriverConfig } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { z } from 'zod'

/** 渠道账号表单的字段结构；配置项按驱动动态渲染，布尔值以 `true` / `false` 字符串保存 */
export const messageChannelFormSchema = z.object({
  code: z.string(),
  name: z.string(),
  provider: z.string(),
  rateLimit: z.string(),
  remark: z.string(),
  config: z.record(z.string(), z.string()),
  clearedSecrets: z.array(z.string()),
})

/** 渠道账号表单值 */
export type MessageChannelFormValues = z.infer<typeof messageChannelFormSchema>

/**
 * 新建表单默认值，驱动默认取第一个已安装的驱动
 *
 * @param drivers 已安装的驱动
 * @returns 新建表单初始值
 */
export function createDefaultMessageChannelForm(drivers: MessageChannelDriverResult[]): MessageChannelFormValues {
  const driver = drivers[0]

  return {
    code: '',
    name: '',
    provider: driver?.provider ?? '',
    rateLimit: '',
    remark: '',
    config: createDriverConfig(driver),
    clearedSecrets: [],
  }
}

/**
 * 用已保存的普通配置填充编辑表单；密钥不返回前端，输入框留空表示保留原值
 *
 * @param row 渠道账号详情
 * @param drivers 已安装的驱动，用于补齐未保存的配置项
 * @returns 编辑表单初始值
 */
export function pickMessageChannelForm(row: MessageChannelResult, drivers: MessageChannelDriverResult[]): MessageChannelFormValues {
  const driver = drivers.find(item => item.provider === row.provider)

  return {
    code: row.code,
    name: row.name,
    provider: row.provider,
    rateLimit: row.rateLimit == null
      ? ''
      : String(row.rateLimit),
    remark: row.remark ?? '',
    config: {
      ...createDriverConfig(driver),
      ...row.config,
    },
    clearedSecrets: [],
  }
}

/**
 * 每分钟发送上限，留空表示不限
 *
 * @param value 表单中的输入
 * @returns 上限，留空时不提交
 */
function toRateLimit(value: string): { rateLimit?: number } {
  return value.trim() === ''
    ? {}
    : {
        rateLimit: Number(value),
      }
}

/**
 * 按投递模式依赖关系收集当前可见的驱动配置项键集合（支持级联依赖并拦截循环引用）
 *
 * @param fields 驱动声明的配置项列表
 * @param config 当前表单配置值
 * @returns 当前可见和参与校验的配置项键集合
 */
export function collectVisibleDriverFieldKeys(
  fields: readonly MessageChannelDriverFieldResult[],
  config: Record<string, string>,
): Set<string> {
  const byKey = new Map(fields.map(field => [field.key, field]))

  const cache = new Map<string, boolean>()

  /**
   * 递归判断单个驱动配置项是否可见
   *
   * @param field 待判断的配置项
   * @param visiting 本次沿依赖关系向上查找时已经访问的字段键
   * @returns 当前需要显示和校验时返回 true
   */
  function isVisible(field: MessageChannelDriverFieldResult, visiting: Set<string>): boolean {
    // 1. 已判断的字段直接复用结果，无条件的字段始终显示
    const cached = cache.get(field.key)

    if (cached !== undefined) {
      return cached
    }
    if (!field.visibleWhenKey) {
      cache.set(field.key, true)
      return true
    }

    // 2. 沿依赖向上检查，遇到循环时隐藏这一组字段
    if (visiting.has(field.key)) {
      return false
    }

    visiting.add(field.key)

    const controller = byKey.get(field.visibleWhenKey)

    const controllerVisible = controller
      ? isVisible(controller, visiting)
      : true

    visiting.delete(field.key)

    // 3. 上级字段可见且取值匹配时，才显示当前字段
    const visible = controllerVisible
      && (config[field.visibleWhenKey] ?? '') === (field.visibleWhenValue ?? '')

    cache.set(field.key, visible)
    return visible
  }

  const visibleKeys = new Set<string>()

  for (const field of fields) {
    if (isVisible(field, new Set())) {
      visibleKeys.add(field.key)
    }
  }
  return visibleKeys
}

/**
 * 过滤掉当前模式下隐藏的配置项与已清除密钥键，避免切换投递模式后提交残留值
 *
 * @param value 表单提交值
 * @param driver 驱动定义，未找到时保留全部配置项
 * @returns 仅包含当前可见配置项的 config 与 clearedSecrets
 */
function visibleDriverPayload(
  value: MessageChannelFormValues,
  driver?: MessageChannelDriverResult,
): { config: Record<string, string>, clearedSecrets: string[] } {
  if (!driver) {
    return {
      config: compactDriverConfig(value.config),
      clearedSecrets: value.clearedSecrets,
    }
  }

  const visibleKeys = collectVisibleDriverFieldKeys(driver.fields, value.config)

  const filtered: Record<string, string> = {}

  for (const [key, item] of Object.entries(value.config)) {
    if (visibleKeys.has(key)) {
      filtered[key] = item
    }
  }

  return {
    config: compactDriverConfig(filtered),
    clearedSecrets: value.clearedSecrets.filter(key => visibleKeys.has(key)),
  }
}

/**
 * 生成新建参数
 *
 * @param value 表单提交值
 * @param driver 所选驱动定义，用于剔除隐藏模式字段
 * @returns 新建渠道账号参数
 */
export function buildMessageChannelCreateParams(value: MessageChannelFormValues, driver?: MessageChannelDriverResult): MessageChannelCreateParams {
  const { config } = visibleDriverPayload(value, driver)

  return {
    code: value.code.trim(),
    name: value.name.trim(),
    provider: value.provider,
    config,
    ...toRateLimit(value.rateLimit),
    ...(value.remark
      ? { remark: value.remark }
      : {}),
  }
}

/**
 * 生成修改参数，保留 id 和版本号
 *
 * @param row 编辑前的渠道账号
 * @param value 表单提交值
 * @param driver 所选驱动定义，用于剔除隐藏模式字段
 * @returns 修改渠道账号参数
 */
export function buildMessageChannelUpdateParams(row: MessageChannelResult, value: MessageChannelFormValues, driver?: MessageChannelDriverResult): MessageChannelUpdateParams {
  return {
    ...withVersion(row),
    name: value.name.trim(),
    ...visibleDriverPayload(value, driver),
    ...toRateLimit(value.rateLimit),
    remark: value.remark,
  }
}

/**
 * 生成连接测试参数；编辑时带上 id，未填写的密钥由后端沿用原值
 *
 * @param row 编辑中的渠道账号，新建时为 null
 * @param value 当前表单值
 * @param driver 所选驱动定义，用于剔除隐藏模式字段
 * @returns 连接测试参数
 */
export function buildMessageChannelTestParams(row: Nullable<MessageChannelResult>, value: MessageChannelFormValues, driver?: MessageChannelDriverResult): MessageChannelTestParams {
  return {
    ...(row
      ? { id: row.id }
      : { provider: value.provider }),
    ...visibleDriverPayload(value, driver),
  }
}

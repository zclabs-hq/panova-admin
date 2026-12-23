import type {
  FileStorageConfigResult,
  FileStorageCreateParams,
  FileStorageDriverResult,
  FileStorageTestParams,
  FileStorageUpdateParams,
} from '@panova/framework/service/api'
import { compactDriverConfig, createDriverConfig } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { z } from 'zod'

/** 存储配置表单的字段结构；配置项按驱动动态渲染，布尔值以 `true` / `false` 字符串保存 */
export const fileStorageFormSchema = z.object({
  code: z.string(),
  name: z.string(),
  provider: z.string(),
  remark: z.string(),
  config: z.record(z.string(), z.string()),
  clearedSecrets: z.array(z.string()),
})

/** 存储配置表单值 */
export type FileStorageFormValues = z.infer<typeof fileStorageFormSchema>

/**
 * 新建表单默认值，驱动默认取第一个已启用的驱动
 *
 * @param drivers 已启用的驱动
 * @returns 新建表单初始值
 */
export function createDefaultFileStorageForm(drivers: FileStorageDriverResult[]): FileStorageFormValues {
  const driver = drivers[0]

  return {
    code: '',
    name: '',
    provider: driver?.provider ?? '',
    remark: '',
    config: createDriverConfig(driver),
    clearedSecrets: [],
  }
}

/**
 * 用已保存的普通配置填充编辑表单；密钥不返回前端，输入框留空表示保留原值
 *
 * @param row 存储配置详情
 * @param drivers 已启用的驱动，用于补齐未保存的配置项
 * @returns 编辑表单初始值
 */
export function pickFileStorageForm(row: FileStorageConfigResult, drivers: FileStorageDriverResult[]): FileStorageFormValues {
  const driver = drivers.find(item => item.provider === row.provider)

  return {
    code: row.code,
    name: row.name,
    provider: row.provider,
    remark: row.remark ?? '',
    config: {
      ...createDriverConfig(driver),
      ...row.config,
    },
    clearedSecrets: [],
  }
}

/**
 * 生成新建参数
 *
 * @param value 表单提交值
 * @returns 新建存储配置参数
 */
export function buildFileStorageCreateParams(value: FileStorageFormValues): FileStorageCreateParams {
  return {
    code: value.code.trim(),
    name: value.name.trim(),
    provider: value.provider,
    config: compactDriverConfig(value.config),
    ...(value.remark
      ? { remark: value.remark }
      : {}),
  }
}

/**
 * 生成修改参数，保留 id 和版本号
 *
 * @param row 编辑前的存储配置
 * @param value 表单提交值
 * @returns 修改存储配置参数
 */
export function buildFileStorageUpdateParams(row: FileStorageConfigResult, value: FileStorageFormValues): FileStorageUpdateParams {
  return {
    ...withVersion(row),
    name: value.name.trim(),
    config: compactDriverConfig(value.config),
    clearedSecrets: value.clearedSecrets,
    remark: value.remark,
  }
}

/**
 * 生成连接测试参数；编辑时带上 id，未填写的密钥由后端沿用原值
 *
 * @param row 编辑中的存储配置，新建时为 null
 * @param value 当前表单值
 * @returns 连接测试参数
 */
export function buildFileStorageTestParams(row: Nullable<FileStorageConfigResult>, value: FileStorageFormValues): FileStorageTestParams {
  return {
    ...(row
      ? { id: row.id }
      : { provider: value.provider }),
    config: compactDriverConfig(value.config),
    clearedSecrets: value.clearedSecrets,
  }
}

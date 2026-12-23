import type { CommonStatus, FileStorageFieldType } from '@panova/framework/enums'
import type { BaseVO, PageParams, StatusSearchValue } from '@panova/framework/service/types'

/** 驱动的一个配置项，与 `SysFileStorageDriverVO.Field` 对应 */
export interface FileStorageDriverFieldResult {
  key: string
  type: FileStorageFieldType
  required: boolean
  /** 是否为密钥字段；密钥值可提交，查询时不返回 */
  secret: boolean
  defaultValue: Nullable<string>
}

/** 已启用的存储驱动及其配置项 */
export interface FileStorageDriverResult {
  provider: string
  fields: FileStorageDriverFieldResult[]
}

/** 存储配置，与 `SysFileStorageVO` 对应；不含密钥内容 */
export interface FileStorageConfigResult extends BaseVO {
  code: string
  name: string
  provider: string
  /** 已保存的普通配置项，不含密钥 */
  config: Record<string, string>
  /** 已保存的密钥字段名，用于提示哪些密钥可以留空保留 */
  secretKeys: string[]
  /** 1 表示平台默认存储 */
  isDefault: 0 | 1
  status: CommonStatus
  remark?: Nullable<string>
  /** 对应驱动插件是否已启用 */
  providerAvailable: boolean
}

/** 存储配置查询条件 */
export type FileStorageSearchParams = Pick<FileStorageConfigResult, 'provider'> & {
  /** 名称或存储标识 */
  keyword: string
  status: StatusSearchValue
}

/** 存储配置分页参数 */
export type FileStoragePageParams = FileStorageSearchParams & PageParams

/** 新建存储配置 */
export type FileStorageCreateParams = Pick<FileStorageConfigResult, 'code' | 'name' | 'provider' | 'config' | 'remark'>

/** 修改存储配置：标识和驱动不可改，密钥留空保持原值 */
export type FileStorageUpdateParams = Pick<FileStorageConfigResult, 'id' | 'name' | 'config' | 'remark'> & {
  version: number
  /** 需要清除原值的可选密钥 */
  clearedSecrets: string[]
}

/** 连接测试：编辑已有配置时传 id，未填写的密钥沿用原值 */
export type FileStorageTestParams = Partial<Pick<FileStorageConfigResult, 'id' | 'provider'>> & Pick<FileStorageUpdateParams, 'config' | 'clearedSecrets'>

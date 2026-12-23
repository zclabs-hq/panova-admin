import type { CommonStatus, CustomFieldType } from '@panova/framework/enums'
import type { BaseVO, PageParams, StatusSearchValue } from '@panova/framework/service/types'

/** 自定义字段定义，与后端 SysCustomFieldDefVO 对应 */
export interface SysCustomFieldDefResult extends BaseVO {
  entityCode: string
  fieldKey: string
  label: string
  fieldType: CustomFieldType
  dictCode?: string
  options?: string[]
  required: boolean
  showInTable: boolean
  filterable: boolean
  permissionControlled: boolean
  sort: number
  status: CommonStatus
}

/** 支持自定义字段的已注册业务实体，与后端 SysCustomFieldEntityVO 对应 */
export interface SysCustomFieldEntityResult {
  entityCode: string
  label: string
  /** 该实体是否接入字段级权限 */
  supportsFieldPermission: boolean
}

/** 自定义字段搜索条件，与后端 SysCustomFieldDefQueryDTO 对应 */
export type CustomFieldDefSearchParams = Partial<Pick<SysCustomFieldDefResult, 'entityCode' | 'fieldKey' | 'label'>> & {
  fieldType?: CustomFieldType | ''
  status?: StatusSearchValue
}

/** 自定义字段分页查询参数 */
export type CustomFieldDefPageParams = CustomFieldDefSearchParams & PageParams

/** 新增自定义字段定义参数，与后端 SysCustomFieldDefCreateDTO 对应 */
export type CustomFieldDefCreateParams = Pick<
  SysCustomFieldDefResult,
  'entityCode' | 'fieldKey' | 'label' | 'fieldType' | 'dictCode' | 'options' | 'required' | 'showInTable' | 'filterable' | 'permissionControlled' | 'sort'
>

/** 更新自定义字段定义参数，与后端 SysCustomFieldDefUpdateDTO 对应 */
export type CustomFieldDefUpdateParams = Pick<
  SysCustomFieldDefResult,
  'id' | 'version' | 'label' | 'fieldType' | 'dictCode' | 'options' | 'required' | 'showInTable' | 'filterable' | 'permissionControlled' | 'sort'
>

/** 切换自定义字段启停状态参数，与后端 SysCustomFieldDefStatusDTO 对应 */
export interface CustomFieldDefStatusParams {
  status: CommonStatus
  version: number
}

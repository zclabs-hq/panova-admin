import type { CommonStatus } from '@panova/framework/enums'
import type { BaseVO, PageParams, StatusSearchValue } from '@panova/framework/service/types'

/** 字典接口返回的数据，字段与后端 `SysDictVO` 一一对应 */
export type SysDictResult = BaseVO & {
  /** 字典名称 */
  name: string
  /** 字典编码（全局唯一，内置字典不可修改） */
  code: string
  /** 描述 */
  description?: string
  /** 是否内置：0-否 1-是 */
  builtin: CommonStatus
  /** 排序值 */
  sort: number
  /** 状态：0-禁用 1-启用 */
  status: CommonStatus
  /** 归属租户 ID；空表示平台字典，租户工作区只读 */
  tenantId?: string | null
}

/** 字典创建参数 */
export type SysDictCreateParams =
  Pick<SysDictResult, 'name' | 'code'>
  & Partial<Pick<SysDictResult, 'description' | 'sort' | 'status' | 'builtin'>>

/** 字典更新参数（内置字典禁止修改 `code`） */
export type SysDictUpdateParams =
  Pick<SysDictResult, 'id' | 'name'>
  & { version: number }
  & Partial<Pick<SysDictResult, 'code' | 'description' | 'sort' | 'status' | 'builtin'>>

/** 字典搜索参数 */
export type SysDictSearchParams =
  Partial<Pick<SysDictResult, 'name' | 'code'>>
  & { status?: StatusSearchValue }

/** 字典分页查询参数 */
export type SysDictPageParams = SysDictSearchParams & PageParams

/** 字典项接口返回的数据，字段与后端 `SysDictItemVO` 一一对应 */
export type SysDictEntryResult = BaseVO & {
  /** 所属字典 ID */
  dictId: string
  /** 所属字典编码，由后端一并返回，前端可以直接展示 */
  dictCode?: string
  /** 展示文案 */
  label: string
  /** 字典值（统一字符串，前端按需转换） */
  value: string
  /** 描述 */
  description?: string
  /** 扩展 JSON 字符串（如 en-US、description-en-US、color、icon） */
  extra?: string
  /** 是否内置：0-否 1-是 */
  builtin?: CommonStatus
  /** 排序值 */
  sort: number
  /** 状态：0-禁用 1-启用 */
  status: CommonStatus
  /** 字典所属的租户 ID，为空时该项在租户工作区只读 */
  tenantId?: string | null
}

/** 字典单项与批量选项接口共用的选项结构，由 system/dict 维护 */
export type DictOption = Pick<
  SysDictEntryResult,
  'value' | 'label' | 'dictCode' | 'extra' | 'description' | 'sort'
> & {
  /** 是否禁用（禁用项仍可展示但不可选） */
  disabled?: boolean
}

/** 字典项创建参数 */
export type SysDictItemCreateParams =
  Pick<SysDictEntryResult, 'dictId' | 'label' | 'value'>
  & Partial<Pick<SysDictEntryResult, 'description' | 'extra' | 'sort' | 'status' | 'builtin'>>

/** 字典项更新参数 */
export type SysDictItemUpdateParams =
  Pick<SysDictEntryResult, 'id' | 'label' | 'value'>
  & { version: number }
  & Partial<Pick<SysDictEntryResult, 'description' | 'extra' | 'sort' | 'status' | 'builtin'>>

/** 字典项搜索参数 */
export type SysDictItemSearchParams =
  Partial<Pick<SysDictEntryResult, 'dictId' | 'dictCode' | 'label'>>
  & { status?: StatusSearchValue }

/** 字典项分页查询参数 */
export type SysDictItemPageParams = SysDictItemSearchParams & PageParams

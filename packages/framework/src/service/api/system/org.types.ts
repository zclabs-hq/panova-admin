import type { CommonStatus, OrgType } from '@panova/framework/enums'
import type { BaseVO } from '@panova/framework/service/types'

/** 组织接口返回的数据，字段与后端 `SysOrgVO` 一一对应 */
export interface SysOrgResult extends BaseVO {
  /** 父节点 ID，0 表示顶级 */
  parentId: string
  /** 组织类型：1 集团/母公司，2 子公司，3 分公司 */
  orgType: OrgType
  /** 组织名称 */
  name: string
  /** 组织编码 */
  code: string
  /** 组织简称 */
  abbr?: string
  /** 层级深度 */
  level?: number
  /** 祖先节点 ID 串 */
  ancestors?: string
  /** 法定代表人/负责人姓名 */
  legalPerson?: string
  /** 联系电话 */
  phone?: string
  /** 联系邮箱 */
  email?: string
  /** 详细地址 */
  address?: string
  /** 统一社会信用代码（纳税人识别号） */
  taxCode?: string
  /** 营业执照号 */
  businessLicenseNo?: string
  /** 成立日期 */
  establishedDate?: Nullable<string>
  /** 官方网站 */
  website?: string
  /** 描述 */
  description?: string
  /** 排序值 */
  sort: number
  /** 状态：0-禁用 1-启用 */
  status: CommonStatus
}

/** 组织树接口返回的数据，字段与后端 `SysOrgTreeVO` 一一对应 */
export interface SysOrgTreeResult extends SysOrgResult {
  /** 子节点 */
  children?: SysOrgTreeResult[]
}

/** 组织创建参数 */
export type OrgCreateParams =
  & Omit<SysOrgResult, keyof BaseVO | 'parentId' | 'level' | 'ancestors' | 'sort' | 'status'>
  & Partial<Pick<SysOrgResult, 'parentId' | 'sort' | 'status'>>

/** 组织更新参数 */
export type OrgUpdateParams = OrgCreateParams & {
  id: string
  version: number
  /** 状态变更同步到下级组织和其中的部门；停用时存在启用的下级必须传 true，启用时传 true 会一并启用 */
  cascade?: boolean
}

/** 停用或启用组织时可以一并处理的下级，字段与后端 `SysOrgStatusImpactVO` 一一对应 */
export interface SysOrgStatusImpactResult {
  /** 状态与目标不同的下级组织数，包含各层级 */
  childOrgCount: number
  /** 本组织和下级组织中状态与目标不同的部门数 */
  deptCount: number
}

/** 组织搜索参数 */
export type OrgSearchParams = Partial<Pick<SysOrgResult, 'name' | 'code' | 'orgType' | 'status'>>

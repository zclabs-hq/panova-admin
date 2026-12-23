import type { OrgType } from '@panova/framework/enums'
import type { OrgCreateParams, OrgUpdateParams, SysOrgTreeResult } from '@panova/framework/service/api'
import { COMMON_STATUS, ORG_TYPE } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { getKeys } from '@panova/utils/object'
import { getTreeIndentClass } from '@panova/utils/tree'
import { pick } from 'es-toolkit'
import { z } from 'zod'
import { ROOT_PARENT_ID } from './org-tree'

export type { OrgType }

/** 组织表单字段及基础校验结构 */
export const orgFormSchema = z.object({
  parentId: z.string(),
  orgType: z.literal([ORG_TYPE.GROUP, ORG_TYPE.SUBSIDIARY, ORG_TYPE.BRANCH]),
  name: z.string(),
  code: z.string(),
  abbr: z.string(),
  // 后端可选文本字段在表单中统一使用空字符串表示未填写
  legalPerson: z.string(),
  phone: z.string(),
  email: z.string(),
  address: z.string(),
  taxCode: z.string(),
  businessLicenseNo: z.string(),
  establishedDate: z.string(),
  website: z.string(),
  description: z.string(),
  sort: z.number(),
  status: commonStatusField,
})

/** 组织表单字段类型 */
export type OrgFormValues = z.infer<typeof orgFormSchema>

/** 新建组织的初始表单值 */
const defaultOrgForm: OrgFormValues = {
  parentId: ROOT_PARENT_ID,
  orgType: ORG_TYPE.GROUP,
  name: '',
  code: '',
  abbr: '',
  legalPerson: '',
  phone: '',
  email: '',
  address: '',
  taxCode: '',
  businessLicenseNo: '',
  establishedDate: '',
  website: '',
  description: '',
  sort: 0,
  status: COMMON_STATUS.ENABLED,
}

/** 组织表单可写字段键集合 */
const orgFormKeys = getKeys(defaultOrgForm)

/**
 * 创建新增组织表单默认值；根据父节点推导 parentId 和组织类型
 *
 * @param parent 父组织，不传表示新增顶级组织
 * @returns 预填层级信息的表单默认值
 */
export function createDefaultOrgForm(parent?: Nullable<SysOrgTreeResult>): OrgFormValues {
  return {
    ...defaultOrgForm,
    parentId: parent?.id ?? ROOT_PARENT_ID,
    orgType: deriveChildOrgType(parent),
  }
}

/**
 * 编辑回显：从行数据映射表单字段，可选文本缺失时写入空串
 *
 * @param row 当前编辑的组织行
 * @returns 可直接回显到表单的字段值
 */
export function pickOrgForm(row: SysOrgTreeResult): OrgFormValues {
  return {
    ...defaultOrgForm,
    ...pick(row, orgFormKeys),
    parentId: row.parentId || ROOT_PARENT_ID,
    // 未填成立日期时接口返回 null，会盖掉默认空串，日期校验失败却不提示，保存没有反应
    establishedDate: row.establishedDate ?? '',
  }
}

/**
 * 根据父组织推导新增下级时的默认类型：顶级为集团，集团下为子公司，子公司和分公司下为分公司
 *
 * @param parent 父组织，不传表示新增顶级组织
 * @returns 推导出的组织类型
 */
function deriveChildOrgType(parent?: Nullable<SysOrgTreeResult>): OrgType {
  if (!parent) {
    return ORG_TYPE.GROUP
  }
  if (parent.orgType === ORG_TYPE.GROUP) {
    return ORG_TYPE.SUBSIDIARY
  }
  return ORG_TYPE.BRANCH
}

/**
 * 返回当前表单中组织类型字段的可选值集合：编辑时只能保留原有类型，不能改变层级；
 * 新增时按父节点确定唯一可选的下级类型
 *
 * @param row 编辑中的组织行，新增时不传
 * @param parent 新增下级时的父节点，顶级新增不传
 * @returns 组织类型字段允许选择的值集合
 */
export function getAllowedOrgTypes(row?: Nullable<SysOrgTreeResult>, parent?: Nullable<SysOrgTreeResult>): OrgType[] {
  if (row) {
    return [row.orgType]
  }
  return [
    deriveChildOrgType(parent),
  ]
}

/**
 * 分支机构是叶子节点，不允许在其下继续创建子组织
 *
 * @param node 待判断的组织节点
 * @returns 允许创建下级组织时为 true
 */
export function canCreateChildOrg(node: SysOrgTreeResult): boolean {
  return node.orgType !== ORG_TYPE.BRANCH
}

export { getTreeIndentClass }

/**
 * 生成新增组织接口参数；顶级节点 parentId 提交为空
 *
 * @param value 表单提交值
 * @returns 新增组织接口入参
 */
export function buildOrgCreateParams(value: OrgFormValues): OrgCreateParams {
  return {
    ...value,
    parentId: value.parentId === ROOT_PARENT_ID
      ? undefined
      : value.parentId,
  }
}

/**
 * 生成编辑组织接口参数
 *
 * @param row 编辑前的组织行，提供 id 与乐观锁 version
 * @param value 表单提交值
 * @returns 编辑组织接口入参，含 id 与 version
 */
export function buildOrgUpdateParams(row: SysOrgTreeResult, value: OrgFormValues): OrgUpdateParams {
  return {
    ...buildOrgCreateParams(value),
    ...withVersion(row),
  }
}

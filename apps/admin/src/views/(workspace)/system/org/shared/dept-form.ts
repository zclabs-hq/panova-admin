import type { DeptUpdateParams, SysDeptTreeResult } from '@panova/framework/service/api'
import { COMMON_STATUS } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { withVersion } from '@panova/framework/lib/version'
import { getKeys } from '@panova/utils/object'
import { pick } from 'es-toolkit'
import { z } from 'zod'
import { ROOT_PARENT_ID } from './org-tree'

/** 部门表单字段及基础校验结构 */
export const deptFormSchema = z.object({
  orgId: z.string(),
  parentId: z.string(),
  name: z.string(),
  code: z.string(),
  sort: z.number(),
  status: commonStatusField,
})

/** 部门表单字段类型 */
export type DeptFormValues = z.infer<typeof deptFormSchema>

/** 新建部门的初始表单值 */
const defaultDeptForm: DeptFormValues = {
  orgId: '',
  parentId: ROOT_PARENT_ID,
  name: '',
  code: '',
  sort: 0,
  status: COMMON_STATUS.ENABLED,
}

/** 部门表单可写字段键集合 */
const deptFormKeys = getKeys(defaultDeptForm)

/**
 * 创建新增部门表单默认值，按当前组织和父部门预填 orgId、parentId
 *
 * @param orgId 部门归属的组织 id，取左侧当前选中组织
 * @param parent 父部门，不传表示在组织下新增顶级部门（parentId 为 0）
 * @returns 预填归属信息的表单默认值
 */
export function createDefaultDeptForm(orgId: string, parent?: Nullable<SysDeptTreeResult>): DeptFormValues {
  return {
    ...defaultDeptForm,
    orgId,
    parentId: parent?.id ?? ROOT_PARENT_ID,
  }
}

/**
 * 编辑回显：从行数据映射表单字段，根节点 parentId 回显为 0
 *
 * @param row 当前编辑的部门行
 * @returns 可直接回显到表单的字段值
 */
export function pickDeptForm(row: SysDeptTreeResult): DeptFormValues {
  return {
    ...defaultDeptForm,
    ...pick(row, deptFormKeys),
    parentId: row.parentId || ROOT_PARENT_ID,
  }
}

/**
 * 生成编辑部门接口参数
 *
 * @param row 编辑前的部门行，提供 id 与乐观锁 version
 * @param value 表单提交值
 * @returns 编辑部门接口入参，含 id 与 version
 */
export function buildDeptUpdateParams(row: SysDeptTreeResult, value: DeptFormValues): DeptUpdateParams {
  return {
    ...value,
    ...withVersion(row),
  }
}

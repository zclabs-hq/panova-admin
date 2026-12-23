import type {
  SysDeptTreeResult,
  UserContextNode,
  UserContextResult,
  UserContextUpdateParams,
} from '@panova/framework/service/api'
import { COMMON_STATUS } from '@panova/framework/enums'
import { findPrimary } from '@panova/framework/lib/form'
import { flattenTree } from '@panova/utils/tree'
import { isPresent } from '@panova/utils/value'
import { uniq } from 'es-toolkit'
import { buildPositionCompositeKey, parsePositionCompositeKey } from './user-transfer-options'

/** 已保存但已失效的直属上级，只用于回显和提示，保存前必须取消选择 */
export interface InvalidLeader {
  userId: string
  name: string
}

/** 用户归属配置表单值 */
export interface UserContextFormValues {
  orgIds: string[]
  primaryOrgId: string
  deptIds: string[]
  primaryDeptId: string
  principalDeptIds: string[]
  /** 各部门归属的直属上级，键为部门 ID，值为上级用户 ID 列表；未设置的部门不出现 */
  leaderUserIds: Record<string, string[]>
  /** 已保存的直属上级里已离开工作区或被停用的，键为部门 ID */
  invalidLeaders: Record<string, InvalidLeader[]>
  positionIds: string[]
  /** 每个已选部门对应一个主岗位，值格式为 `positionId:deptId` */
  primaryPositionKeys: string[]
}

/** 组织、部门和岗位归属的表单默认值 */
const defaultUserContextForm: UserContextFormValues = {
  orgIds: [],
  primaryOrgId: '',
  deptIds: [],
  primaryDeptId: '',
  principalDeptIds: [],
  leaderUserIds: {},
  invalidLeaders: {},
  positionIds: [],
  primaryPositionKeys: [],
}

/**
 * 创建空的用户归属配置表单
 *
 * @returns 各数组字段均为全新引用的空表单
 */
export function createDefaultUserContextForm(): UserContextFormValues {
  return {
    ...defaultUserContextForm,
    orgIds: [],
    deptIds: [],
    principalDeptIds: [],
    leaderUserIds: {},
    invalidLeaders: {},
    positionIds: [],
  }
}

/**
 * 读取主归属 ID；后端没有标记主项时使用第一项
 *
 * @param nodes 同一维度的归属节点列表
 * @returns 主项 id，列表为空时为空串
 */
function pickPrimaryContextNodeId(nodes: UserContextNode[]): string {
  return findPrimary(nodes)?.id ?? ''
}

/**
 * 把标记为主岗位的节点转成由岗位和部门组成的复合 key 列表
 *
 * @param nodes 岗位归属节点列表
 * @returns 主岗位的复合 key 列表
 */
function pickPrimaryPositionKeys(nodes: UserContextNode[]): string[] {
  return nodes
    .filter(node => node.primaryFlag === COMMON_STATUS.ENABLED)
    .map(node => buildPositionCompositeKey(node.id, node.deptId ?? ''))
}

/**
 * 补齐各部门的主岗位；保留仍然有效的主岗位键；对于没有任何主岗位的部门，
 * 默认把该部门下第一个岗位设为主岗位，保证每个有岗位的部门都有一个主岗位
 *
 * @param positionIds 当前已选岗位的复合 key 列表
 * @param primaryPositionKeys 变更前的主岗位复合 key，不在当前已选岗位中的项会被移除
 * @returns 每个有岗位的部门都恰有一个主岗位的复合 key 列表
 */
function fillMissingPrimaryPositions(
  positionIds: string[],
  primaryPositionKeys: string[],
): string[] {
  const validPrimary = uniq(primaryPositionKeys.filter(key => positionIds.includes(key)))

  const primarySet = new Set(validPrimary)

  const keysByDept = new Map<string, string[]>()

  for (const key of positionIds) {
    const { deptId } = parsePositionCompositeKey(key)

    const list = keysByDept.get(deptId) ?? []

    list.push(key)
    keysByDept.set(deptId, list)
  }

  const next = [...validPrimary]

  for (const keys of keysByDept.values()) {
    if (!keys.some(key => primarySet.has(key)) && keys.length > 0) {
      next.push(keys[0]!)
      primarySet.add(keys[0]!)
    }
  }

  return uniq(next)
}

/**
 * 取各部门已设置的直属上级
 *
 * @param depts 部门归属节点列表
 * @returns 部门 ID 到上级用户 ID 列表，未设置上级的部门不出现
 */
function pickLeaderUserIds(depts: UserContextNode[]): Record<string, string[]> {
  return Object.fromEntries(
    depts
      .filter(dept => (dept.leaders ?? []).length > 0)
      .map(dept => [
        dept.id,
        dept.leaders!.map(leader => leader.id),
      ]),
  )
}

/**
 * 取已失效的直属上级，姓名缺失时退回用户 ID 展示
 *
 * @param depts 部门归属节点列表
 * @returns 部门 ID 到失效上级列表，上级都有效或未设置时不出现
 */
function pickInvalidLeaders(depts: UserContextNode[]): Record<string, InvalidLeader[]> {
  return Object.fromEntries(
    depts.flatMap((dept) => {
      const invalid = (dept.leaders ?? []).filter(leader => leader.validFlag === COMMON_STATUS.DISABLED)

      return invalid.length > 0
        ? [
            [
              dept.id,
              invalid.map(leader => ({
                userId: leader.id,
                name: [leader.name, leader.id].find(isPresent) ?? '',
              })),
            ],
          ]
        : []
    }),
  )
}

/**
 * 把后端返回的用户归属配置转换成表单可回显的数据
 *
 * @param value 后端归属配置，空值按空表单处理
 * @returns 可直接回显到归属表单的字段值
 */
export function pickUserContextForm(value: UserContextResult): UserContextFormValues {
  if (!value) {
    return createDefaultUserContextForm()
  }

  const depts = value.depts ?? []

  const positionKeys = (value.positions ?? []).map(item => buildPositionCompositeKey(item.id, item.deptId ?? ''))

  return {
    orgIds: value.orgs.map(item => item.id),
    primaryOrgId: pickPrimaryContextNodeId(value.orgs),
    deptIds: depts.map(item => item.id),
    primaryDeptId: pickPrimaryContextNodeId(depts),
    principalDeptIds: depts.filter(d => d.principalFlag === COMMON_STATUS.ENABLED).map(d => d.id),
    leaderUserIds: pickLeaderUserIds(depts),
    invalidLeaders: pickInvalidLeaders(depts),
    positionIds: positionKeys,
    primaryPositionKeys: pickPrimaryPositionKeys(value.positions ?? []),
  }
}

/**
 * 把表单里的归属配置转换成保存接口需要的参数
 *
 * @param value 已整理并通过校验的表单值
 * @returns 归属配置保存接口入参
 */
export function buildUserContextUpdateParams(
  value: UserContextFormValues,
): Omit<UserContextUpdateParams, 'memberId' | 'memberVersion'> {
  return {
    orgs: value.orgIds.map(orgId => ({
      orgId,
      primaryFlag: value.primaryOrgId === orgId
        ? COMMON_STATUS.ENABLED
        : COMMON_STATUS.DISABLED,
    })),
    depts: value.deptIds.map(deptId => ({
      deptId,
      primaryFlag: value.primaryDeptId === deptId
        ? COMMON_STATUS.ENABLED
        : COMMON_STATUS.DISABLED,
      principalFlag: value.principalDeptIds.includes(deptId)
        ? COMMON_STATUS.ENABLED
        : COMMON_STATUS.DISABLED,
      leaderUserIds: value.leaderUserIds[deptId] ?? [],
    })),
    positions: value.positionIds.map((key) => {
      // 岗位用 `positionId:deptId` 存在表单里，提交前拆回接口需要的两个字段
      const { positionId, deptId } = parsePositionCompositeKey(key)

      const primarySet = new Set(value.primaryPositionKeys)

      return {
        positionId,
        deptId,
        primaryFlag: primarySet.has(key)
          ? COMMON_STATUS.ENABLED
          : COMMON_STATUS.DISABLED,
      }
    }),
  }
}

/**
 * 当前主项仍在已选列表时保留，否则退回第一个已选项
 *
 * @param ids 当前已选 id 列表
 * @param current 变更前的主项 id
 * @returns 仍有效的主项 id，列表为空时为空串
 */
function findFirstSelected(ids: string[], current: string): string {
  return ids.includes(current)
    ? current
    : ids[0] ?? ''
}

/**
 * 只保留仍在已选部门里的记录，部门被取消选择后对应的直属上级一并丢弃
 *
 * @param record 以部门 ID 为键的记录
 * @param deptIds 当前已选部门 ID
 * @returns 只含已选部门的新记录
 */
function pickByDeptIds<T>(record: Record<string, T>, deptIds: string[]): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([deptId]) => deptIds.includes(deptId)))
}

/**
 * 根据当前已选组织和部门，清理无效的部门、岗位和主归属
 *
 * @param value 待清理的表单值
 * @param options 部门树与岗位候选项，为空时按无候选处理（级联全部清空）
 * @returns 只保留有效归属且主项齐全的新表单值
 */
export function normalizeUserContextForm(
  value: UserContextFormValues,
  options: Nullish<{ deptTree?: SysDeptTreeResult[], positions?: UserContextNode[] }>,
): UserContextFormValues {
  // 1. 整理已选组织，并读取当前可选部门
  const orgIds = uniq(value.orgIds.filter(Boolean))

  const orgIdSet = new Set(orgIds)

  const depts = flattenTree(options?.deptTree ?? [], dept => dept)

  // 2. 组织变更后，只保留仍属于已选组织的部门
  const selectableDeptIds = new Set(depts.filter(dept => orgIdSet.has(dept.orgId)).map(dept => dept.id))

  const deptIds = uniq(value.deptIds.filter(Boolean)).filter(id => selectableDeptIds.has(id))

  const deptIdSet = new Set(deptIds)

  // 3. 部门变更后，只保留仍属于已选部门的岗位
  const selectablePositionKeys = new Set(
    (options?.positions ?? [])
      .filter(item => item.deptId && deptIdSet.has(item.deptId))
      .map(item => buildPositionCompositeKey(item.id, item.deptId!)),
  )

  const positionIds = uniq(value.positionIds.filter(Boolean)).filter(key => selectablePositionKeys.has(key))

  // 4. 重新确定主组织、主部门和主岗位，移除已取消部门的负责人配置
  return {
    orgIds,
    primaryOrgId: findFirstSelected(orgIds, value.primaryOrgId),
    deptIds,
    primaryDeptId: findFirstSelected(deptIds, value.primaryDeptId),
    principalDeptIds: uniq(value.principalDeptIds.filter(Boolean)).filter(id => deptIds.includes(id)),
    leaderUserIds: pickByDeptIds(value.leaderUserIds, deptIds),
    invalidLeaders: pickByDeptIds(value.invalidLeaders, deptIds),
    positionIds,
    primaryPositionKeys: fillMissingPrimaryPositions(
      positionIds,
      value.primaryPositionKeys,
    ),
  }
}

/**
 * 找出仍保留着已失效直属上级的部门，保存前必须取消选择
 *
 * @param value 归属表单值
 * @returns 首个异常部门的 id，全部正常时为 null
 */
export function findInvalidLeaderDept(value: UserContextFormValues): Nullable<string> {
  return value.deptIds.find((deptId) => {
    const selected = value.leaderUserIds[deptId] ?? []

    return (value.invalidLeaders[deptId] ?? []).some(leader => selected.includes(leader.userId))
  }) ?? null
}

/**
 * 找出主岗位数量不等于 1 的部门（漏设或多设都算）
 *
 * @param value 归属表单值
 * @returns 首个异常部门的 id，全部正常时为 null
 */
export function findMissingPrimaryPositionDept(value: UserContextFormValues): Nullable<string> {
  const primarySet = new Set(value.primaryPositionKeys)

  const keysByDept = new Map<string, string[]>()

  for (const key of value.positionIds) {
    const { deptId } = parsePositionCompositeKey(key)

    const list = keysByDept.get(deptId) ?? []

    list.push(key)
    keysByDept.set(deptId, list)
  }

  for (const [deptId, keys] of keysByDept) {
    const primaryCount = keys.filter(key => primarySet.has(key)).length

    if (primaryCount !== 1)
      return deptId
  }

  return null
}

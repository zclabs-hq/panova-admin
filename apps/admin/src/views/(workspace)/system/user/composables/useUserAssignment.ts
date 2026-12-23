import type { UserContextOptionsResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { TransferOptionValue, TreeTransferOption } from '@panova/ui/components/ui-ext/transfer'
import type { Ref, WritableComputedRef } from 'vue'
import type { UserContextFormValues } from '../shared/user-context'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  buildDeptTreeTransferOptions,
  buildExpandedDeptIdSet,
  buildOrgIdNameMap,
  buildOrgTreeTransferOptions,
  buildPositionTreeTransferOptions,
  cloneUserContextFormValues,
  parsePositionCompositeKey,
  toStringIds,
} from '../shared/user-transfer-options'

/** 用户归属分配的范围：组织、部门或岗位 */
export type AssignmentScope = 'org' | 'dept' | 'position'

interface UseUserAssignmentOptions {
  contextOptions: Readonly<Ref<Nullable<UserContextOptionsResult>>>
  value: Readonly<Ref<UserContextFormValues>>
  /** 正在配置的用户 ID，直属上级候选中要排除本人；新增态为空串 */
  userId: Readonly<Ref<string>>
  onChange: (next: UserContextFormValues) => void
}

type IdsKey = 'orgIds' | 'deptIds' | 'positionIds'
type PrimaryKey = 'primaryOrgId' | 'primaryDeptId'

interface ScopeConfig {
  idsKey: IdsKey
  primaryKey?: PrimaryKey
}

/** 组织和部门维度的已选字段与主项字段映射 */
const scopeConfigs: Record<Exclude<AssignmentScope, 'position'>, ScopeConfig> = {
  org: {
    idsKey: 'orgIds',
    primaryKey: 'primaryOrgId',
  },
  dept: {
    idsKey: 'deptIds',
    primaryKey: 'primaryDeptId',
  },
}

/**
 * 管理用户归属配置中的可选项、已选项、主要归属、部门负责人状态和部门直属上级
 *
 * @param opts 候选项数据、当前表单值和变更回调
 * 表单值由父层持有，这里只读并通过 onChange 回写
 * @returns 三个维度的穿梭框绑定值、可选项与主归属/负责人操作方法
 */
export function useUserAssignment(opts: UseUserAssignmentOptions) {
  const { t } = useI18n()

  /** 当前上下文允许选择的组织树 */
  const orgTree = computed(() => opts.contextOptions.value?.orgTree ?? [])

  /** 当前上下文允许选择的部门树 */
  const deptTree = computed(() => opts.contextOptions.value?.deptTree ?? [])

  /** 当前上下文允许选择的岗位列表 */
  const positions = computed(() => opts.contextOptions.value?.positions ?? [])

  /** 部门和岗位分组使用的组织名称索引 */
  const orgNameMap = computed(() => buildOrgIdNameMap(orgTree.value))

  /** 保留原有组织层级的穿梭框选项 */
  const orgTreeOptions = computed<TreeTransferOption[]>(() => {
    return buildOrgTreeTransferOptions(orgTree.value)
  })

  /** 按已选组织分组的部门穿梭框选项 */
  const deptTreeOptions = computed<TreeTransferOption[]>(() => {
    const orgIds = opts.value.value.orgIds

    return buildDeptTreeTransferOptions({
      deptTree: deptTree.value,
      orgIds,
      orgNameMap: orgNameMap.value,
    })
  })

  /** 已选部门及其下级部门 ID */
  const expandedDeptIdSet = computed<Set<string>>(() => buildExpandedDeptIdSet({
    deptTree: deptTree.value,
    selectedDeptIds: opts.value.value.deptIds,
  }))

  /** 挂在已选部门下的岗位穿梭框选项 */
  const positionTreeOptions = computed<TreeTransferOption[]>(() => buildPositionTreeTransferOptions({
    deptTree: deptTree.value,
    orgIds: opts.value.value.orgIds,
    expandedDeptIdSet: expandedDeptIdSet.value,
    positions: positions.value,
    orgNameMap: orgNameMap.value,
  }))

  /**
   * 每次变更都克隆一份表单值，再把新值交给父层保存，避免直接改 props 传入的数据
   *
   * @param mutator 负责修改表单副本的方法
   */
  function updateValue(mutator: (next: UserContextFormValues) => void) {
    const next = cloneUserContextFormValues(opts.value.value)

    mutator(next)
    opts.onChange(next)
  }

  /**
   * 给组织、部门、岗位三个穿梭框生成双向绑定值，写入时统一转成字符串 ID
   *
   * @param scope 归属维度
   * @returns 对应维度已选 id 的可写计算属性
   */
  function createIdsModel(scope: AssignmentScope): WritableComputedRef<TransferOptionValue[]> {
    const idsKey = scope === 'position'
      ? 'positionIds'
      : scopeConfigs[scope].idsKey

    return computed({
      get: () => opts.value.value[idsKey],
      set: (ids) => {
        updateValue((next) => {
          next[idsKey] = toStringIds(ids)
        })
      },
    })
  }

  /** 三个归属维度的可写选中值 */
  const idsModels: Record<AssignmentScope, WritableComputedRef<TransferOptionValue[]>> = {
    org: createIdsModel('org'),
    dept: createIdsModel('dept'),
    position: createIdsModel('position'),
  }

  // 根据当前页签显示对应的可选项
  const treeOptionsMap = {
    org: orgTreeOptions,
    dept: deptTreeOptions,
    position: positionTreeOptions,
  }

  /**
   * 设置主组织、主部门，或给某个部门指定主岗位
   *
   * @param scope 归属维度：org / dept 直接覆盖主项，position 按部门维度替换
   * @param id 组织或部门 id；岗位场景传「部门-岗位」复合 key
   */
  function setPrimary(scope: AssignmentScope, id: string) {
    if (scope === 'position') {
      // 主岗位按部门维度保存：同一个部门只能保留一个主岗位
      const { deptId } = parsePositionCompositeKey(id)

      updateValue((next) => {
        const withoutDept = next.primaryPositionKeys.filter(
          key => parsePositionCompositeKey(key).deptId !== deptId,
        )

        next.primaryPositionKeys = [...withoutDept, id]
      })
      return
    }

    const config = scopeConfigs[scope]

    updateValue((next) => {
      if (config.primaryKey)
        next[config.primaryKey] = id
    })
  }

  /**
   * 切换部门负责人标记，允许同时选择多个部门
   *
   * @param id 要切换负责人状态的部门 ID
   */
  function togglePrincipal(id: string) {
    updateValue((next) => {
      const set = new Set(next.principalDeptIds)

      if (set.has(id)) {
        set.delete(id)
      }
      else {
        set.add(id)
      }
      next.principalDeptIds = [...set]
    })
  }

  /**
   * 判断当前行是否已经设为主组织、主部门或主岗位
   *
   * @param scope 归属维度
   * @param id 组织或部门 id；岗位场景传「部门-岗位」复合 key
   * @returns 已是主归属时为 true
   */
  function isPrimary(scope: AssignmentScope, id: TransferOptionValue): boolean {
    if (scope === 'position')
      return opts.value.value.primaryPositionKeys.includes(String(id))

    const config = scopeConfigs[scope]

    return config.primaryKey
      ? opts.value.value[config.primaryKey] === String(id)
      : false
  }

  /**
   * 判断当前部门是否标记为负责人部门
   *
   * @param id 部门 id
   * @returns 已标记负责人时为 true
   */
  function isPrincipal(id: TransferOptionValue): boolean {
    return opts.value.value.principalDeptIds.includes(String(id))
  }

  /** 直属上级候选：当前工作区的有效成员，排除正在配置的本人 */
  const leaderOptions = computed<SelectOption<string>[]>(() =>
    (opts.contextOptions.value?.leaderCandidates ?? [])
      .filter(member => member.id !== opts.userId.value)
      .map(member => ({
        label: `${member.name} (${member.account})`,
        value: member.id,
        searchText: `${member.name} ${member.account}`,
      })),
  )

  /**
   * 某个部门可选的直属上级；已保存但已失效的上级补成禁用项，用来回显姓名并提示取消选择
   *
   * @param deptId 部门 id
   * @returns 候选项；有失效上级时排在最前
   */
  function listLeaderOptions(deptId: string): SelectOption<string>[] {
    const invalid = opts.value.value.invalidLeaders[deptId] ?? []

    return [
      ...invalid.map(leader => ({ label: leader.name, value: leader.userId, disabled: true })),
      ...leaderOptions.value,
    ]
  }

  /**
   * 读取某个部门当前选择的直属上级
   *
   * @param deptId 部门 id
   * @returns 上级用户 ID 列表，未设置时为空数组
   */
  function getLeaders(deptId: string): string[] {
    return opts.value.value.leaderUserIds[deptId] ?? []
  }

  /**
   * 设置某个部门的直属上级，空列表表示清除
   *
   * @param deptId 部门 id
   * @param leaderIds 上级用户 ID 列表
   */
  function setLeaders(deptId: string, leaderIds: string[]) {
    updateValue((next) => {
      if (leaderIds.length > 0) {
        next.leaderUserIds[deptId] = leaderIds
      }
      else {
        delete next.leaderUserIds[deptId]
      }
    })
  }

  /**
   * 判断某个部门当前选中的直属上级里是否包含已失效的
   *
   * @param deptId 部门 id
   * @returns 仍选着已离开工作区或被停用的上级时为 true
   */
  function hasInvalidLeader(deptId: string): boolean {
    const selected = getLeaders(deptId)

    return (opts.value.value.invalidLeaders[deptId] ?? []).some(leader => selected.includes(leader.userId))
  }

  /** 是否已选择至少一个组织 */
  const hasOrgSelected = computed(() => opts.value.value.orgIds.length > 0)

  /** 是否已选择至少一个部门 */
  const hasDeptSelected = computed(() => opts.value.value.deptIds.length > 0)

  /** 已选部门下是否存在可选岗位 */
  const hasPositionCandidates = computed(() => {
    const deptIdSet = expandedDeptIdSet.value

    if (deptIdSet.size === 0) {
      return false
    }
    return positions.value.some(node => Boolean(node.deptId) && deptIdSet.has(String(node.deptId)))
  })

  /** 各归属维度当前已选数量 */
  const selectedCounts = computed<Record<AssignmentScope, number>>(() => ({
    org: opts.value.value.orgIds.length,
    dept: opts.value.value.deptIds.length,
    position: opts.value.value.positionIds.length,
  }))

  /**
   * 当前页签的提示文案：部门依赖组织，岗位依赖部门
   *
   * @param scope 归属维度
   * @returns 前置条件未满足时的提示文案，可正常操作时为空串
   */
  function disabledHint(scope: AssignmentScope): string {
    if (scope === 'dept' && !hasOrgSelected.value) {
      return t('page.system.user.contextSelectOrgFirst')
    }
    if (scope === 'position' && !hasDeptSelected.value) {
      return t('page.system.user.contextSelectDeptFirst')
    }
    if (scope === 'position' && hasDeptSelected.value && !hasPositionCandidates.value) {
      return t('page.system.user.contextNoDeptPosition')
    }
    return ''
  }

  return {
    idsModels,
    treeOptionsMap,
    setPrimary,
    togglePrincipal,
    isPrimary,
    isPrincipal,
    listLeaderOptions,
    getLeaders,
    setLeaders,
    hasInvalidLeader,
    hasOrgSelected,
    hasDeptSelected,
    selectedCounts,
    disabledHint,
  }
}

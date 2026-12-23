import type { AuthRoleSummary } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useViewport } from '@panova/utils/composables/useViewport'
import { getUserDisplayName } from '@panova/utils/display'
import { computed } from 'vue'
import { findPrimaryDept, formatPrimaryPositionsSummary } from '../shared'
import { useProfileAssignments } from './useProfileAssignments'
import { useProfileEdit } from './useProfileEdit'
import { useProfileIdentities } from './useProfileIdentities'
import { useProfileIdentityFlow } from './useProfileIdentityFlow'
import { useProfileLoginSessions } from './useProfileLoginSessions'
import { useProfilePassword } from './useProfilePassword'

/**
 * 个人中心页面需要的几块状态
 *
 * @returns 名片、个人资料、登录方式、登录设备和组织岗位信息
 */
export function useProfilePage() {
  /** 与个人中心两栏布局使用相同断点，宽屏始终显示名片 */
  const { isCompact } = useViewport()

  /** 窄屏名片默认收起，切换分区时保留用户的展开选择 */
  const { state: summaryVisible, setValue: setSummaryVisible } = useBoolean()

  /** 宽屏显示完整名片，回到窄屏后恢复先前的展开状态 */
  const summaryExpanded = computed(() => !isCompact.value || summaryVisible.value)

  /** 当前登录用户的资料、角色与归属摘要 */
  const authStore = useAuthStore()

  /** 当前用户资料跟随登录态更新 */
  const user = computed(() => authStore.userProfile)

  /** 归属查询使用当前用户 ID */
  const userId = computed(() => user.value?.id ?? '')

  /** 按姓名、昵称、账号取值的展示名 */
  const displayName = computed(() => getUserDisplayName(user.value))

  /** 当前用户角色摘要 */
  const rolesSummary = computed<AuthRoleSummary[]>(() => authStore.rolesSummary ?? [])

  /** 组织、部门和岗位归属信息 */
  const assignments = useProfileAssignments(userId)

  /** 基础资料保存 */
  const profileEdit = useProfileEdit()

  /** 当前用户修改密码的流程 */
  const password = useProfilePassword()

  /** 账号、邮箱和手机号的验证状态与身份验证令牌 */
  const identities = useProfileIdentities()

  /** 验证与换绑弹窗的流程 */
  const identityFlow = useProfileIdentityFlow(identities)

  /** 登录设备和会话管理 */
  const loginSessions = useProfileLoginSessions()

  return {
    summary: {
      expanded: summaryExpanded,
      setExpanded: setSummaryVisible,
      user,
      displayName,
      rolesSummary,
      primaryOrg: assignments.primaryOrg,
      primaryDept: computed(() => findPrimaryDept(assignments.depts.value)),
      primaryPositionsSummary: computed(() => formatPrimaryPositionsSummary(assignments.positions.value)),
      pendingContacts: identities.pendingContacts,
    },
    basic: {
      user,
      submitting: profileEdit.submitting,
      handleSave: profileEdit.handleSubmit,
    },
    password: {
      open: password.editing,
      submitting: password.submitting,
      handleOpenDialog: password.startEditing,
      handleCloseDialog: password.stopEditing,
      handleSave: password.handleSubmit,
    },
    identities,
    identityFlow,
    loginSessions,
    assignments,
  }
}

export type UseProfilePageReturn = ReturnType<typeof useProfilePage>
export type UseProfileSummaryCtx = UseProfilePageReturn['summary']
export type UseProfileBasicCtx = UseProfilePageReturn['basic']
export type UseProfilePasswordCtx = UseProfilePageReturn['password']

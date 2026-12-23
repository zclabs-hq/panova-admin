import type { SysUserRow, UserJoinParams, UserSearchParams } from '@panova/framework/service/api'
import type { UserFormValues } from '../shared/user-form'
import { selectionColumn } from '@panova/framework/components/data-table'
import { useConfirmAction, useTablePage } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE, RESULT_CODE, toCommonStatus } from '@panova/framework/enums'
import {
  fetchUserById,
  fetchUserCreate,
  fetchUserDelete,
  fetchUserJoin,
  fetchUserPage,
  fetchUserResetPassword,
  fetchUserToggleStatus,
  fetchUserUpdate,
} from '@panova/framework/service/api'
import { BizError } from '@panova/framework/service/request-error'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useSystemSettingStore } from '@panova/framework/stores/system-setting'
import { toast } from '@panova/ui/lib/toast'
import { generatePassword, sha256 } from '@panova/utils/crypto'
import { getUserDisplayName } from '@panova/utils/display'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useUserIdentities, useUserResetPassword } from '@/views/(shared)/system/user'
import {
  buildUserCreateParams,
  buildUserUpdateParams,
} from '../shared/user-form'
import {
  createUserRowActions,
} from '../table/actions'
import { createUserColumns } from '../table/columns'
import { useUserContext } from './useUserContext'
import { useUserInvite } from './useUserInvite'
import { useUserOrgTreePanel } from './useUserOrgTreePanel'

/** 用户基础信息表单的提交参数 */
interface UserOperateSubmitForm {
  /** 用户基础信息表单值 */
  value: UserFormValues
}

/** 管理租户用户页的组织筛选、账号操作和密码重置 */
export function useUserPage() {
  const { t } = useI18n()

  /** 启停状态字典 */
  const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

  /** 判断加入权限，批量移出时识别内置 admin 账号 */
  const authStore = useAuthStore()

  /** 当前生效的密码策略，随机密码长度不低于策略最小长度 */
  const settingStore = useSystemSettingStore()

  // 左侧组织树面板：负责组织选中、关键字过滤与"仅看未分配"开关
  const orgTree = useUserOrgTreePanel()

  /** 重置与切换组织时使用相同的筛选条件 */
  function orgFilter() {
    return {
      orgId: orgTree.selectedOrg.value?.id ?? '',
      unassigned: toCommonStatus(orgTree.unassignedOnly.value),
    }
  }

  const resetPassword = useUserResetPassword<SysUserRow>({
    reset: (row, newPassword) => fetchUserResetPassword({ id: row.id, newPassword }),
    confirmMessage: row => t('page.system.user.resetPasswordConfirm', {
      name: getUserDisplayName(row),
    }),
  })

  // 创建用户遇到已有账号时，先确认是否改为发送邀请，对方接受后才加入租户
  const invite = useConfirmAction<UserJoinParams>({
    api: target => fetchUserJoin({ account: target.account }),
    message: target => t('page.system.user.inviteConfirm', { account: target?.account ?? '' }),
    successMessage: () => t('page.system.user.inviteRequestSubmitted'),
    onSuccess: () => handleInviteSuccess(),
  })

  /** 租户用户表格列，含批量选择 */
  const columns = computed(() => [
    selectionColumn<SysUserRow>({
      disabledReason: row => authStore.isAdminAccount(row.account)
        ? t('dataTable.disabledReason.builtinAdmin')
        : undefined,
    }),
    ...createUserColumns(t, statusDict),
  ])

  /** 租户用户分页查询和新增、编辑、删除流程 */
  const page = useTablePage<
    SysUserRow,
    UserFormValues,
    UserSearchParams
  >({
    table: {
      tableKey: TABLE_KEY.WORKSPACE_USER,
      immediate: false,
      // 租户内启停只改成员关系，行状态改用成员状态，通用的启停按钮和确认文案才与实际修改对象一致
      fetchPage: async (params, context) => {
        const result = await fetchUserPage(params, context)

        return {
          ...result,
          data: result.data.map(row => ({ ...row, status: row.memberStatus ?? row.status })),
        }
      },
      columns,
      defaultSearchParams: orgFilter,
      enableRowSelection: row => !authStore.isAdminAccount(row.original.account),
      tableFilter: 'advanced',
      filteringMode: 'off',
    },
    form: {
      create: async (value) => {
        // 1. 生成符合最小长度要求的初始密码，请求只发送摘要
        const plainPassword = generatePassword(settingStore.passwordRule.minLength)

        const hashedPassword = await sha256(plainPassword)

        // 2. 创建账号，请求失败时由表单提交处理
        const created = await fetchUserCreate(buildUserCreateParams(value, hashedPassword))

        // 3. 确认账号创建成功后，才显示初始密码供管理员转交
        resetPassword.reveal(plainPassword)
        return created
      },
      update: (row, value) => fetchUserUpdate(buildUserUpdateParams(row, value)),
    },
    remove: {
      api: fetchUserDelete,
      // 租户内删除只移出成员关系，账号本身保留
      message: row =>
        t('page.system.user.removeConfirm', {
          name: getUserDisplayName(row),
        }),
      selectedMessage: count => t('page.system.user.batchRemoveConfirm', { count }),
    },
    status: {
      api: (row, newStatus) => fetchUserToggleStatus(row.id, newStatus),
      name: row => getUserDisplayName(row),
    },
  })

  /** 编辑抽屉打开时查询邮箱、手机号的验证状态，已验证的一项可以解除 */
  const identities = useUserIdentities(computed(() =>
    page.form.open.value && page.form.mode.value === 'edit'
      ? page.form.row.value?.id ?? null
      : null))

  // 组织树加载期间只记录筛选变化，加载结束后按最终条件启动分页
  watch([
    orgTree.rootLoading,
    () => orgTree.selectedOrg.value?.id,
    orgTree.unassignedOnly,
  ], ([loading]) => {
    if (!loading)
      void page.table.updateSearchParams(orgFilter())
  })

  /** 提交邀请请求后关闭新增抽屉，成员在对方接受后才出现在列表 */
  function handleInviteSuccess() {
    page.form.handleCloseSheet()
  }

  /** 邀请已有账号弹层与本租户邀请列表 */
  const inviteSheet = useUserInvite()

  /** 用户归属配置的加载与保存状态 */
  const context = useUserContext({
    editRow: page.form.row,
    onSuccess: () => page.table.refresh(),
  })

  /**
   * 编辑前重新读取用户详情和归属配置
   * @param row 当前操作的用户行
   */
  async function handleEdit(row: SysUserRow) {
    // 详情失败时不打开抽屉，也不启动归属加载；共享账号标记只在分页结果里，打开时沿用当前行的值
    const detail = await page.form.handleOpenEditSheetAfterFetch(
      () => fetchUserById(row.id),
      loaded => page.form.handleOpenEditSheet({ ...loaded, sharedAccountFlag: row.sharedAccountFlag }),
    )

    if (!detail)
      return

    context.error.value = ''
    void context.loadUserContextForEdit(row.id)
  }

  /** 打开新增弹层前先把归属配置表单重置为初始状态 */
  function handleCreate() {
    context.reset()
    page.form.handleOpenCreateSheet()
  }

  /**
   * 提交基础信息，新增时遇到已有账号则询问是否发出邀请
   * @param form 基础信息表单的提交值
   */
  async function handleOperateSubmit(form: UserOperateSubmitForm) {
    // 1. 记录提交时的弹层快照与模式，避免异步返回时抽屉已切换
    const isCurrentSheet = page.form.captureOpen()

    const creating = page.form.mode.value === 'create'

    // 2. 提交基础资料，非已有账号可邀请错误时按通用请求错误提示
    try {
      await page.form.handleSubmit(form.value)
    }
    catch (error) {
      if (!isCurrentSheet()) {
        return
      }
      if (!creating || !(error instanceof BizError) || error.code !== RESULT_CODE.ACCOUNT_EXISTS_INVITABLE) {
        toastRequestError(error)
        return
      }

      // 3. 遇到已有账号时保留新增抽屉，按邀请权限决定提示无权或弹出邀请确认
      if (!inviteSheet.canInvite.value) {
        toast.error(t('page.system.user.inviteDenied'))
        return
      }
      invite.handleOpenDialog({ account: form.value.account })
    }
  }

  /** 表格行内操作项，行内菜单和右键菜单共用 */
  const rowActions = createUserRowActions(t, {
    onEdit: handleEdit,
    onResetPassword: resetPassword.handleOpenDialog,
    onDelete: page.remove.handleOpenDialog,
    onStatusChange: page.status.handleOpenDialog,
  })

  void orgTree.refresh().catch(toastRequestError)

  return {
    orgTree,
    table: page.table,
    operate: {
      form: page.form,
      identities,
      remove: page.remove,
      status: page.status,
      context,
      resetPassword,
      invite,
      inviteSheet,
      handleCreate,
      submit: handleOperateSubmit,
      rowActions,
    },
  }
}

export type UseUserPageReturn = ReturnType<typeof useUserPage>
export type UseUserOrgTreePanelCtx = UseUserPageReturn['orgTree']
export type UseUserTableCtx = UseUserPageReturn['table']
export type UseUserOperateCtx = UseUserPageReturn['operate']

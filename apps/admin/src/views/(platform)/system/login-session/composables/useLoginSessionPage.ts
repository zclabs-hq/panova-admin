import type { LoginSessionResult, LoginSessionSearchParams } from '@panova/framework/service/api'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE, isLoginSessionActive } from '@panova/framework/enums'
import { fetchLoginSessionPage, fetchLoginSessionRevoke } from '@panova/framework/service/api'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatLoginSessionTarget } from '../shared'
import { createLoginSessionRowActions } from '../table/actions'
import { createLoginSessionColumns } from '../table/columns'

/**
 * 登录会话页：分页查看与撤销登录会话
 *
 * @returns 表格、筛选项、撤销流与行操作，供页面组件绑定
 */
export function useLoginSessionPage() {
  const { t } = useI18n()

  /** 会话状态字典 */
  const statusDict = useDict(DICT_TYPE.LOGIN_SESSION_STATUS)

  /** 登录设备字典 */
  const deviceDict = useDict(DICT_TYPE.LOGIN_DEVICE)

  /** 工作区类型字典 */
  const contextTypeDict = useDict(DICT_TYPE.WORKSPACE_TYPE)

  /** 下线原因字典 */
  const revokeReasonDict = useDict(DICT_TYPE.LOGIN_SESSION_REVOKE_REASON)

  /** 会话状态筛选选项 */
  const statusOptions = statusDict.options

  /** 登录设备筛选选项 */
  const deviceOptions = deviceDict.options

  /** 会话列表的列定义 */
  const columns = computed(() => createLoginSessionColumns(t, { contextType: contextTypeDict, revokeReason: revokeReasonDict }))

  /** 服务端分页查询与搜索状态 */
  const table = useServerDataTable<LoginSessionResult, LoginSessionSearchParams>({
    tableKey: TABLE_KEY.PLATFORM_LOGIN_SESSION,
    fetchPage: fetchLoginSessionPage,
    defaultSearchParams: () => ({ keyword: '', loginDevice: '', status: '' }),
    columns,

    showIndex: false,
  })

  /** 撤销活跃会话的确认和提交流程 */
  const revoke = useConfirmAction<LoginSessionResult>({
    api: row => fetchLoginSessionRevoke(row.id),
    message: row => t('page.system.loginSession.revokeConfirm', {
      target: row
        ? formatLoginSessionTarget(row, deviceDict.label(row.loginDevice))
        : '',
    }),
    // 只有活跃会话才能撤销，已经结束的行直接不弹确认
    beforeOpen: row => isLoginSessionActive(row.status),
    successMessage: () => t('page.system.loginSession.revokeSuccess'),
    onSuccess: () => table.refresh(),
  })

  /** 每行按状态显示的操作 */
  const rowActions = computed(() => createLoginSessionRowActions(t, {
    onRevoke: revoke.handleOpenDialog,
  }))

  return {
    table,
    statusOptions,
    deviceOptions,
    statusDict,
    deviceDict,
    contextTypeDict,
    revoke,
    rowActions,
  }
}

export type UseLoginSessionPageReturn = ReturnType<typeof useLoginSessionPage>

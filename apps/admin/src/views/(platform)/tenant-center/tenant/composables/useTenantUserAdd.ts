import type { SysUserRow } from '@panova/framework/service/api'
import { DEFAULT_PAGINATION, SEARCH_DEBOUNCE_MAX_WAIT_MS, SEARCH_DEBOUNCE_MS } from '@panova/framework/constants'
import { COMMON_STATUS } from '@panova/framework/enums'
import { fetchPlatformUserPage, fetchTenantUserAdd } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { watchDebounced } from '@vueuse/core'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

interface UseTenantUserAddOptions {
  tenantId: () => Nullish<string>
  onSuccess: () => Promise<void>
}

/**
 * 加入租户成员：从已有启用账号中搜索并选择一位用户加入当前租户
 * 后端检查用户是否存在、是否重复加入，失败时显示后端返回的提示
 *
 * @param options 提供目标租户 id 的取值函数与加入成功后的刷新回调
 * @returns 弹窗状态、候选人搜索与提交流程
 */
export function useTenantUserAdd(options: UseTenantUserAddOptions) {
  const { t } = useI18n()

  /** 成员加入弹窗的开关状态 */
  const { state: open, setTrue: showDialog, setValue: setOpen } = useBoolean()

  /** 提交中禁止重复加入 */
  const { state: submitting, setTrue: startSubmitting, setFalse: stopSubmitting } = useBoolean()

  /** 只让最新候选账号搜索回写列表 */
  const { loading: querying, run, invalidate } = useRaceGuard()

  /** 候选账号搜索词 */
  const keyword = ref('')

  /** 当前页的启用账号候选 */
  const userOptions = ref<SysUserRow[]>([])

  /** 准备加入当前租户的账号 */
  const selectedUser = ref<Nullable<SysUserRow>>(null)

  /** 选中账号且未提交时才能确认 */
  const canSubmit = computed(() => Boolean(selectedUser.value) && !submitting.value)

  // 打开弹窗会把关键字重置成空并立刻查询
  // 侦听器收到相同的空关键字时跳过查询，避免重复请求
  let lastRequestedKeyword: Nullable<string> = null

  /**
   * 只从启用账号里搜索候选人，与租户初始管理员选择器保持同一套查询条件
   * 平台后台只能调用平台用户分页接口，租户用户分页要求先进入租户工作区
   *
   * @param value 当前输入或选择的值
   */
  async function queryUsers(value = keyword.value) {
    lastRequestedKeyword = value
    await run(async (isStale) => {
      try {
        const userPage = await fetchPlatformUserPage({
          pageNo: DEFAULT_PAGINATION.PAGE_NO,
          pageSize: 10,
          account: value.trim(),
          status: `${COMMON_STATUS.ENABLED}`,
        })

        if (isStale()) {
          return
        }
        userOptions.value = userPage.data
      }
      catch (error) {
        if (!isStale()) {
          toastRequestError(error)
        }
      }
    })
  }

  watchDebounced(
    keyword,
    (value) => {
      if (value !== lastRequestedKeyword) {
        void queryUsers(value)
      }
    },
    { debounce: SEARCH_DEBOUNCE_MS, maxWait: SEARCH_DEBOUNCE_MAX_WAIT_MS },
  )

  /**
   * 同步加人弹窗开关；关闭时忽略未完成搜索的结果，避免旧候选数据写回已关闭的列表
   *
   * @param value 弹窗是否打开
   */
  function handleSetOpen(value: boolean) {
    if (!value) {
      invalidate()
    }
    setOpen(value)
  }

  /** 打开弹窗时清空上次的关键词和选择，并立即查询默认候选账号 */
  function handleOpenDialog() {
    invalidate()
    keyword.value = ''
    selectedUser.value = null
    showDialog()
    void queryUsers('')
  }

  /**
   * 更新成员候选人的搜索关键词
   * @param value 成员候选搜索框的新值
   */
  function setKeyword(value: string) {
    keyword.value = value
  }

  /**
   * 记录当前准备加入租户的用户
   * @param user 准备加入租户的完整账号
   */
  function selectUser(user: SysUserRow) {
    selectedUser.value = user
  }

  /** 校验租户和用户选择后提交加入成员请求 */
  async function submit() {
    const tenantId = options.tenantId()

    const user = selectedUser.value

    if (!tenantId || !user || !canSubmit.value) {
      return
    }

    startSubmitting()
    try {
      await fetchTenantUserAdd({ tenantId, userId: user.id })
      toast.success(t('page.system.tenant.userTable.addSuccess'))
      handleSetOpen(false)
      await options.onSuccess()
    }
    finally {
      stopSubmitting()
    }
  }

  return {
    open,
    setOpen: handleSetOpen,
    handleOpenDialog,
    keyword,
    setKeyword,
    userOptions,
    selectedUser,
    selectUser,
    querying,
    submitting,
    canSubmit,
    submit,
  }
}

export type UseTenantUserAddReturn = ReturnType<typeof useTenantUserAdd>

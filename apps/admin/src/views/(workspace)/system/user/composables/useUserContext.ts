import type { SysUserRow, UserContextOptionsResult, UserContextResult } from '@panova/framework/service/api'
import type { ShallowRef } from 'vue'
import type { UserContextFormValues } from '../shared/user-context'
import { invalidateTableInitializations } from '@panova/framework/composables/table-filter'
import { fetchUserContext, fetchUserContextOptions, fetchUserContextUpdate } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { isEqual } from 'es-toolkit'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  buildUserContextUpdateParams,
  createDefaultUserContextForm,
  findInvalidLeaderDept,
  findMissingPrimaryPositionDept,
  normalizeUserContextForm,
  pickUserContextForm,
} from '../shared/user-context'

interface UseUserContextOptions {
  /** 当前正在编辑的用户行（来自编辑弹层） */
  editRow: Readonly<ShallowRef<Nullable<SysUserRow>>>
  /** 归属配置保存成功后的回调（通常用于刷新表格） */
  onSuccess: () => Promise<void>
}

/**
 * 用户归属配置的加载、校验和保存流程
 *
 * @param options 用户归属流程需要的外部状态和回调
 * @param options.editRow 当前正在编辑的用户行，由编辑弹层注入
 * @param options.onSuccess 保存成功后的回调，通常用来刷新用户表格
 * @returns 归属候选项、表单值与加载、变更、保存方法
 */
export function useUserContext({ editRow, onSuccess }: UseUserContextOptions) {
  const { t } = useI18n()

  /** 只让最新归属查询写回表单 */
  const { loading, run, invalidate } = useRaceGuard()

  /** 归属配置提交中的状态 */
  const {
    state: submitting,
    setTrue: startSubmitting,
    setFalse: stopSubmitting,
  } = useBoolean()

  /** 可分配的组织、部门和岗位候选 */
  const options = shallowRef<Nullable<UserContextOptionsResult>>(null)

  /** 当前用户的归属表单草稿 */
  const value = shallowRef<UserContextFormValues>(createDefaultUserContextForm())

  /** 读取或保存成功的归属配置 */
  const savedValue = shallowRef(value.value)

  /** 是否还有未保存的归属配置 */
  const dirty = computed(() => !isEqual(value.value, savedValue.value))

  /** 最近一次归属校验错误 */
  const error = shallowRef('')

  /** 草稿所属的用户；只有该用户的归属读取成功后才有值，保存前据此核对目标用户 */
  const loadedUserId = shallowRef('')

  /** 已加载的用户归属详情，保存时读取成员 ID 和版本号 */
  let detail: Nullable<UserContextResult> = null

  let optionsInflight: Nullable<Promise<UserContextOptionsResult>> = null

  /**
   * 拉取组织、部门、岗位候选项，已加载的数据直接复用
   *
   * @returns 归属候选项数据；并发调用时共用同一个进行中的请求
   */
  async function loadOptions() {
    if (options.value)
      return options.value
    if (optionsInflight)
      return optionsInflight
    // 多个入口同时触发加载时，共用同一个请求，避免重复调用接口
    optionsInflight = fetchUserContextOptions()
      .then((res) => {
        options.value = res
        return res
      })
      .finally(() => {
        optionsInflight = null
      })
    return optionsInflight
  }

  /**
   * 编辑用户时拉取当前归属配置，并转换成表单可直接使用的数据
   * 先清掉上一位用户的草稿；读取失败时草稿保持空白且不可保存，避免把旧归属或空归属写给当前用户
   *
   * @param userId 目标用户 ID
   */
  async function loadUserContextForEdit(userId: string) {
    // 1. 清空上一个用户的草稿，当前用户读取成功前禁止保存
    value.value = createDefaultUserContextForm()
    savedValue.value = value.value
    loadedUserId.value = ''
    detail = null
    error.value = ''
    try {
      await run(async (isStale) => {
        // 2. 同时读取可分配的归属选项和目标用户的现有归属
        const [loadedOptions, response] = await Promise.all([
          loadOptions(),
          fetchUserContext(userId),
        ])

        if (isStale()) {
          return
        }

        // 3. 仅处理最新查询，移除已失效的归属选项并记录草稿所属用户
        value.value = normalizeUserContextForm(pickUserContextForm(response), loadedOptions)
        savedValue.value = value.value
        detail = response
        loadedUserId.value = userId
      })
    }
    catch (failure) {
      error.value = t('page.system.user.contextLoadFailed')
      toastRequestError(failure)
    }
  }

  /** 清空用户归属表单和上一次校验错误 */
  function reset() {
    invalidate()
    value.value = createDefaultUserContextForm()
    savedValue.value = value.value
    loadedUserId.value = ''
    detail = null
    error.value = ''
  }

  /**
   * 每次选择组织、部门或岗位后，立刻清掉已经对不上的下级选择，并清除上一次的校验错误
   *
   * @param newValue 用户刚刚选择的组织、部门和岗位
   */
  function handleChange(newValue: UserContextFormValues) {
    value.value = normalizeUserContextForm(newValue, options.value)
    error.value = ''
  }

  /**
   * 校验归属表单：选了组织/部门/岗位就必须各自指定一个主项，且不能保留已失效的直属上级
   *
   * @param formValues 已整理好的表单值
   * @returns 校验失败时的错误提示文案，通过时为空串
   */
  function validate(formValues: UserContextFormValues) {
    if (formValues.orgIds.length > 0 && !formValues.primaryOrgId)
      return t('page.system.user.contextPrimaryOrgRequired')
    if (formValues.deptIds.length > 0 && !formValues.primaryDeptId)
      return t('page.system.user.contextPrimaryDeptRequired')
    if (formValues.positionIds.length > 0 && findMissingPrimaryPositionDept(formValues))
      return t('page.system.user.contextPrimaryPositionRequired')
    if (findInvalidLeaderDept(formValues))
      return t('page.system.user.contextLeaderInvalid')
    return ''
  }

  /** 保存归属配置：表单先整理再校验，全部通过后才提交 */
  async function submit() {
    // 1. 确认草稿来自当前编辑的用户，并且已成功读取
    const target = editRow.value

    if (!target || submitting.value)
      return

    if (loadedUserId.value !== target.id || !detail) {
      error.value = t('page.system.user.contextLoadFailed')
      return
    }

    // 2. 清理已失效的组织、部门和岗位归属，再校验主归属与直属上级
    const submitted = value.value

    const normalized = normalizeUserContextForm(submitted, options.value)

    const err = validate(normalized)

    if (err) {
      error.value = err
      return
    }

    // 3. 保存归属配置，成功后同步表单并刷新用户列表
    startSubmitting()
    try {
      const version = await fetchUserContextUpdate(target.id, {
        ...buildUserContextUpdateParams(normalized),
        ...(detail.memberId
          ? { memberId: detail.memberId }
          : {}),
        memberVersion: detail.memberVersion,
      })

      void invalidateTableInitializations()

      if (editRow.value === target) {
        detail = { ...detail, memberVersion: version }
        savedValue.value = normalized
        if (value.value === submitted)
          value.value = normalized
      }
      toast.success(t('common.updateSuccess'))
      await onSuccess()
    }
    finally {
      stopSubmitting()
    }
  }

  return {
    options,
    value,
    dirty,
    error,
    loading,
    submitting,
    reset,
    loadUserContextForEdit,
    handleChange,
    submit,
  }
}

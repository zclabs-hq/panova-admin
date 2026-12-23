import type { TenantUserRow } from '@panova/framework/service/api'
import { useImpersonation } from '@panova/framework/composables/business'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getMemberName } from '../shared'

/** 代入原因会进入审计记录，限制为 512 字，兼顾完整描述与日志可读性 */
const REASON_MAX_LENGTH = 512

/** 这些是平台管理员常见的代入场景，点击后将文案填入原因框，仍可继续编辑 */
const PRESET_REASON_KEYS: string[] = [
  'ticket',
  'reproduce',
  'permission',
  'dataCheck',
  'configurationCheck',
  'releaseVerification',
  'securityAudit',
  'maintenance',
]

/** 代入目标的最小信息：弹窗显示姓名和账号，提交只需要租户 ID 和用户 ID */
export interface TenantImpersonateTarget {
  tenantId: string
  userId: string
  account: string
  name: string
}

/**
 * 平台管理员替客户排查问题时，可以从成员列表直接代入这个人的账号
 * 操作原因会进入审计记录，所以空白或写得太长都不能提交
 *
 * @returns 代入弹窗状态、原因校验与提交流程
 */
export function useTenantUserImpersonate() {
  const { t } = useI18n()

  /** 提交代入请求的共享流程 */
  const impersonation = useImpersonation()

  /** 代入弹窗的开关状态 */
  const {
    state: open,
    setFalse: hideDialog,
    setValue: setOpen,
  } = useBoolean()

  /** 当前待代入的租户成员 */
  const targetUser = ref<Nullable<TenantImpersonateTarget>>(null)

  /** 会写入审计记录的原因草稿 */
  const reason = ref('')

  /** 根据目标成员生成弹窗中展示的姓名，未选择成员时保持为空 */
  const targetName = computed(() => targetUser.value?.name ?? '')

  /** 将常用原因 key 转成本地化文本，语言切换后按钮会同步刷新 */
  const presetReasons = computed(() =>
    PRESET_REASON_KEYS.map(key => ({
      key,
      label: t(`page.system.tenant.impersonateReasonPresets.${key}`),
    })),
  )

  /** 去除首尾空白后得到真正提交到审计记录中的原因文本 */
  const reasonText = computed(() => reason.value.trim())

  /** 在用户开始输入后校验原因，区分空白内容和超过长度限制两类错误 */
  const reasonError = computed(() => {
    // 弹窗初次打开时不显示校验错误，用户输入后再校验
    if (!open.value || reason.value.length === 0) {
      return ''
    }

    // 只敲空格也算没写原因
    if (reasonText.value.length === 0) {
      return t('form.required')
    }

    if (reasonText.value.length > REASON_MAX_LENGTH) {
      return t('page.system.tenant.impersonateReasonTooLong', { max: REASON_MAX_LENGTH })
    }

    return ''
  })

  /** 只有目标成员、有效原因且未处于提交中时，代入按钮才允许点击 */
  const canSubmit = computed(() =>
    Boolean(targetUser.value)
    && reasonText.value.length > 0
    && reasonText.value.length <= REASON_MAX_LENGTH
    && !impersonation.starting.value,
  )

  /**
   * 更新代入原因输入框的内容
   *
   * @param value 文本域当前值
   */
  function setReason(value: string | number) {
    reason.value = String(value)
  }

  /**
   * 将预设的代入原因填入输入框，管理员仍可继续修改
   *
   * @param label 要填入的本地化原因文本
   */
  function applyPreset(label: string) {
    reason.value = label
  }

  /**
   * 针对新目标打开弹窗时清空上次原因，避免上一个人的代入理由被沿用
   *
   * @param target 要代入身份的目标信息
   */
  function openForTarget(target: TenantImpersonateTarget) {
    targetUser.value = target
    reason.value = ''
    setOpen(true)
  }

  /**
   * 从成员表行发起代入：提取弹窗所需的目标信息后打开弹窗
   *
   * @param row 要代入身份的租户成员
   */
  function openForUser(row: TenantUserRow) {
    openForTarget({
      tenantId: row.tenantId,
      userId: row.userId,
      // 成员档案里账号可能缺失，弹窗对空账号只展示姓名行
      account: row.account ?? '',
      name: getMemberName(row),
    })
  }

  /**
   * 校验代入原因并提交租户成员代入请求
   *
   * @returns 提交请求完成后的 Promise
   */
  async function submit() {
    const row = targetUser.value

    // 提交前再次校验代入原因，界面状态不能绕过该约束
    if (!row || !canSubmit.value) {
      toast.warning(reasonError.value || t('form.required'))
      return
    }

    await impersonation.start({
      targetTenantId: row.tenantId,
      targetUserId: row.userId,
      reason: reasonText.value,
    })
    hideDialog()
  }

  return {
    open,
    targetUser,
    targetName,
    reason,
    reasonError,
    reasonMaxLength: REASON_MAX_LENGTH,
    reasonText,
    presetReasons,
    canSubmit,
    submitting: impersonation.starting,
    setOpen,
    openForTarget,
    openForUser,
    setReason,
    applyPreset,
    submit,
  }
}

export type UseTenantUserImpersonateReturn = ReturnType<typeof useTenantUserImpersonate>

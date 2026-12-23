import type { ConfirmDialogContext } from '@panova/framework/components/form'
import type { FormAction } from '@panova/framework/composables/table-page'
import type { CommonStatus } from '@panova/framework/enums'
import type { ComputedRef } from 'vue'
import { COMMON_STATUS } from '@panova/framework/enums'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref } from 'vue'

/** 组织和部门保存时附带的下级处理参数 */
export interface CascadeStatusExtras {
  /** 状态变更是否同步到下级 */
  cascade?: boolean
}

/** 一并处理下级的确认弹窗状态 */
export interface CascadeStatusConfirm extends ConfirmDialogContext {
  /** 弹窗是否用于启用；启用时可以只启用当前节点 */
  enabling: ComputedRef<boolean>
  /** 只改当前节点，下级保持原状态 */
  secondary: () => Promise<void>
}

interface UseCascadeStatusOptions<TRow, TForm> {
  /** 组织或部门的表单抽屉 */
  form: FormAction<TRow, TForm, CascadeStatusExtras>
  /**
   * 查询有多少下级需要一并处理，并生成提醒文案
   *
   * @param row 正在编辑的节点
   * @param enabling 是否从停用改为启用
   * @returns 没有需要一并处理的下级时返回 null
   */
  describeImpact: (row: TRow, enabling: boolean) => Promise<Nullable<string>>
}

/**
 * 停用或启用组织、部门前检查下级：停用时有启用的下级必须确认一并停用，启用时有停用的下级可选择是否一并启用
 *
 * @param options 表单抽屉，以及查询下级数量的方法
 * @returns 保存入口、查询中的状态，以及确认弹窗需要的状态和方法
 */
export function useCascadeStatus<TRow extends { status: CommonStatus }, TForm extends { status: CommonStatus }>(
  options: UseCascadeStatusOptions<TRow, TForm>,
) {
  /** 正在查询需要一并处理的下级，期间保存按钮保持加载状态 */
  const { state: checking, setTrue: startCheck, setFalse: stopCheck } = useBoolean()

  /** 一并处理下级确认弹窗的开关 */
  const { state: open, setTrue: show, setFalse: hide } = useBoolean()

  /** 确认后的保存请求状态 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 弹窗对应的是启用还是停用 */
  const { state: enabling, setValue: setEnabling } = useBoolean()

  /** 弹窗中的提醒文案 */
  const message = ref('')

  // 弹窗打开期间暂存表单值，用户选择后再带上下级处理参数提交
  let pendingValue: Nullable<TForm> = null

  /**
   * 保存表单；编辑时切换了启用状态且有需要一并处理的下级，先打开确认弹窗
   *
   * @param value 校验通过的表单值
   */
  async function handleSubmit(value: TForm) {
    // 1. 只有编辑时改变启用状态才检查下级，其余情况直接保存
    const row = options.form.row.value

    if (options.form.mode.value !== 'edit' || row == null || row.status === value.status) {
      await options.form.handleSubmit(value, {})
      return
    }

    // 2. 查询需要同步变更的下级，读取失败时保留表单并停止保存
    const toEnabled = value.status === COMMON_STATUS.ENABLED

    /** 需要一并处理下级时的提醒文案 */
    let text: Nullable<string>

    startCheck()
    try {
      text = await options.describeImpact(row, toEnabled)
    }
    catch (error) {
      toastRequestError(error)
      return
    }
    finally {
      stopCheck()
    }

    // 3. 没有下级需要同步时直接保存，否则暂存表单等待确认
    if (text == null) {
      await options.form.handleSubmit(value, {})
      return
    }
    pendingValue = value
    setEnabling(toEnabled)
    message.value = text
    show()
  }

  /** 关闭确认弹窗，回到表单抽屉 */
  function handleCloseDialog() {
    hide()
    pendingValue = null
  }

  /**
   * 按用户的选择提交；保存失败时抽屉保持打开，由表单抽屉提示错误
   *
   * @param cascade 是否连同下级一起处理
   */
  async function submitPending(cascade: boolean) {
    const value = pendingValue

    if (value == null) {
      return
    }
    startSubmit()
    try {
      await options.form.handleSubmit(value, { cascade })
    }
    finally {
      stopSubmit()
      handleCloseDialog()
    }
  }

  /** 传给确认弹窗的状态；确认连同下级处理，次要操作只改当前节点 */
  const confirmCtx: CascadeStatusConfirm = {
    open,
    message: computed(() => message.value),
    submitting,
    enabling: computed(() => enabling.value),
    confirm: () => submitPending(true),
    secondary: () => submitPending(false),
    close: handleCloseDialog,
  }

  return { checking, handleSubmit, confirm: confirmCtx }
}

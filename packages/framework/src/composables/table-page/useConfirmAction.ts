import type { ConfirmDialogContext, ConfirmPopoverContext } from '@panova/framework/components/form'
import type { ShallowRef } from 'vue'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef } from 'vue'

/** 单行二次确认动作的配置 */
export interface ConfirmActionOptions<TRow> {
  /** 确认后调用的接口 */
  api: (row: TRow) => Promise<unknown>
  /** 确认提示文案，弹窗关闭时参数为 null */
  message: (row: Nullable<TRow>) => string
  /** 打开弹窗前的检查，返回 `false` 时不打开并由调用处负责提示 */
  beforeOpen?: (row: TRow) => boolean
  /** 确认提交前再次检查，返回 `false` 时中止操作并关闭弹窗 */
  beforeConfirm?: (row: TRow) => Promise<boolean | void> | boolean | void
  /** 成功后的提示文案，省略时不弹提示 */
  successMessage?: () => string
  /** 操作成功后执行，例如刷新列表 */
  onSuccess?: (row: TRow) => Promise<void> | void
}

/** 单行确认动作暴露的状态与触发方法 */
export interface ConfirmAction<TRow> {
  /** 当前等待确认的记录，弹层关闭后清空 */
  row: ShallowRef<Nullable<TRow>>
  /** 打开确认弹窗 */
  handleOpenDialog: (row: TRow) => void
  /** 确认弹窗上下文，可传给 `<ConfirmDialog :ctx="xxx.dialog" />` */
  dialog: ConfirmDialogContext
  /** 为指定行生成行内气泡确认上下文，可传给 `<DataTableRowActionPopover>` 或 `<ConfirmPopover>` */
  rowPopover: (row: TRow) => ConfirmPopoverContext
}

/**
 * 封装“选定一行、二次确认、调用接口”的单行操作，例如撤销会话、归档和重置密码
 * 删除和通用启停分别使用 `useDeleteAction` 与 `useStatusAction`
 * @param options 接口、确认文案与执行前后的检查回调
 * @returns 待处理行、气泡工厂、弹窗上下文和打开方法
 */
export function useConfirmAction<TRow>(options: ConfirmActionOptions<TRow>): ConfirmAction<TRow> {
  /** 确认弹窗的开关状态 */
  const { state: confirmOpen, setTrue: show, setFalse: hide } = useBoolean()

  /** 提交中的防重复执行状态 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 当前等待确认的目标记录；明确标出泛型，避免 TypeScript 丢失行类型 */
  const row: ShallowRef<Nullable<TRow>> = shallowRef<Nullable<TRow>>(null)

  /** 当前待确认记录对应的提示文案 */
  const message = computed(() => options.message(row.value))

  /**
   * 记下目标记录并打开确认弹窗
   * @param target 待执行操作的目标记录
   */
  function handleOpenDialog(target: TRow) {
    if (options.beforeOpen && !options.beforeOpen(target)) {
      return
    }
    row.value = target
    show()
  }

  /**
   * 执行前置校验、接口请求与成功回调，弹窗与气泡共用
   * @param target 待处理的记录
   * @param onDone 检查不通过或请求成功后调用，用于关闭弹窗
   * @returns 请求失败返回 false 以保留弹层，其余情况返回 true
   */
  async function execute(target: TRow, onDone?: () => void) {
    try {
      if (options.beforeConfirm) {
        const allow = await options.beforeConfirm(target)

        if (allow === false) {
          onDone?.()
          return true
        }
      }
      await options.api(target)
      if (options.successMessage) {
        toast.success(options.successMessage())
      }
      onDone?.()
      await options.onSuccess?.(target)
      return true
    }
    catch (error) {
      toastRequestError(error)
      return false
    }
  }

  /** 确认弹窗点击确定后的提交逻辑 */
  async function confirm() {
    const target = row.value

    if (!target) {
      return
    }
    startSubmit()
    try {
      await execute(target, () => {
        hide()
        row.value = null
      })
    }
    finally {
      stopSubmit()
    }
  }

  /**
   * 生成指定行的气泡确认上下文
   * @param target 待处理的目标行
   * @returns 供气泡确认组件读取文案与提交动作的上下文
   */
  function rowPopover(target: TRow): ConfirmPopoverContext {
    return {
      message: () => options.message(target),
      onConfirm: () => execute(target),
    }
  }

  return {
    row,
    handleOpenDialog,
    dialog: {
      open: confirmOpen,
      message,
      submitting,
      confirm,
      close: hide,
    },
    rowPopover,
  }
}

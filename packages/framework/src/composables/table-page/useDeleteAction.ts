import type { ConfirmDialogContext, ConfirmPopoverContext } from '@panova/framework/components/form'
import type { ShallowRef } from 'vue'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/** 删除动作的配置 */
export interface DeleteActionOptions<TRow extends { id: string }> {
  /** 删除接口，单条与批量删除均传入主键数组和对应的行数据 */
  api: (ids: string[], rows: TRow[]) => Promise<unknown>
  /** 返回当前勾选行的主键列表，供批量删除弹窗与气泡使用 */
  selectedIds?: () => string[]
  /** 返回当前勾选的行数据，与 `selectedIds` 配合供批量删除携带版本 */
  selectedRows?: () => TRow[]
  /** 单条删除的确认文案，弹窗关闭时参数为 null */
  message?: (row: Nullable<TRow>) => string
  /** 批量删除的确认文案，参数为待删除记录数 */
  selectedMessage?: (count: number) => string
  /** 单条删除前检查，返回 `false` 时中止删除并保留确认弹层 */
  beforeDelete?: (row: TRow) => Promise<boolean | void> | boolean | void
  /** 批量删除前检查，返回 `false` 时中止整批删除并保留确认弹层 */
  beforeDeleteSelected?: (ids: string[]) => Promise<boolean | void> | boolean | void
  /** 删除成功后执行，例如清空勾选并刷新表格 */
  onSuccess?: (context: { row?: TRow, ids: string[] }) => Promise<void> | void
}

/** 删除动作暴露的弹窗、气泡与触发方法 */
export interface DeleteAction<TRow extends { id: string }> {
  /** 删除确认弹窗上下文，单条与批量共用，可传给 `<ConfirmDialog :ctx="remove.dialog" />` */
  dialog: ConfirmDialogContext
  /** 当前弹窗准备删除的行，批量删除或弹窗关闭时为 `null` */
  row: ShallowRef<Nullable<TRow>>
  /** 为指定行生成行内确认气泡上下文，可传给 `<DataTableRowActionPopover>` 或 `<ConfirmPopover>` */
  rowPopover: (row: TRow) => ConfirmPopoverContext
  /** 批量删除当前勾选行的气泡上下文，可传给 `<DataTableBulkActionPopover>` 或 `<ConfirmPopover>` */
  selectedPopover: ConfirmPopoverContext
  /** 打开单条删除确认弹窗 */
  handleOpenDialog: (row: TRow) => void
  /** 打开批量删除确认弹窗，省略 `ids` 时读取当前勾选行 */
  handleOpenSelectedDialog: (ids?: string[]) => void
}

/**
 * 封装单条和批量删除的确认状态、前置检查、提交状态与成功回调
 * @param options 删除接口、确认文案与前后回调
 * @returns 确认弹窗与气泡所需的状态和打开方法
 */
export function useDeleteAction<TRow extends { id: string }>(
  options: DeleteActionOptions<TRow>,
): DeleteAction<TRow> {
  const { t } = useI18n()

  /** 删除确认弹窗的开关状态 */
  const { state: dialogOpen, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

  /** 删除请求的提交状态，单条与批量共用以防止重复点击 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 当前弹窗准备删除的行；明确标出泛型，避免 TypeScript 推断时丢失行类型 */
  const row: ShallowRef<Nullable<TRow>> = shallowRef<Nullable<TRow>>(null)

  /** 打开批删弹窗时捕获的待删 ID 快照，防止操作期间勾选变化导致误删 */
  const pendingIds = shallowRef<string[]>([])

  /** 打开批删弹窗时固定的待删行数据，避免确认期间勾选变化 */
  const pendingRows = shallowRef<TRow[]>([])

  /**
   * 从当前勾选行中筛选出目标主键对应的行数据
   * @param ids 待删主键列表
   */
  function pickSelectedRows(ids: string[]) {
    const idSet = new Set(ids)

    return (options.selectedRows?.() ?? []).filter(item => idSet.has(item.id))
  }

  /** 当前确认弹窗的提示文案，单条与批量共用 */
  const dialogMessage = computed(() => row.value
    ? (options.message?.(row.value) ?? '')
    : (options.selectedMessage?.(pendingIds.value.length) ?? ''))

  /**
   * 记下待删除记录并打开单条删除确认弹窗
   * @param target 待删除的目标行
   */
  function handleOpenDialog(target: TRow) {
    pendingIds.value = []
    pendingRows.value = []
    row.value = target
    showDialog()
  }

  /**
   * 捕获待删除主键并打开批量删除确认弹窗，未传参时读取当前勾选行
   * @param targetIds 指定待删除的主键列表，省略时读取 `selectedIds`
   */
  function handleOpenSelectedDialog(targetIds?: string[]) {
    const ids = Array.isArray(targetIds)
      ? targetIds
      : (options.selectedIds?.() ?? [])

    if (ids.length === 0) {
      return
    }

    row.value = null
    pendingIds.value = [...ids]
    pendingRows.value = pickSelectedRows(ids)
    showDialog()
  }

  /**
   * 执行单条删除的前置检查、接口提交与成功回调，弹窗与气泡共用
   * @param target 待删除的记录
   * @param onDeleted 请求成功后、触发业务回调前执行，用于关闭确认弹窗
   * @returns 删除成功返回 true，检查不通过或请求失败返回 false 以便保留弹层
   */
  async function removeRow(target: TRow, onDeleted?: () => void) {
    try {
      if (options.beforeDelete) {
        const allow = await options.beforeDelete(target)

        // 检查未通过时保持确认框打开，错误原因由检查函数自行提示
        if (allow === false) {
          return false
        }
      }
      await options.api([target.id], [target])
      toast.success(t('common.deleteSuccess'))
      onDeleted?.()
      await options.onSuccess?.({
        row: target,
        ids: [target.id],
      })
      return true
    }
    catch (error) {
      toastRequestError(error)
      return false
    }
  }

  /**
   * 执行批量删除的前置检查、接口提交与成功回调，弹窗与气泡共用
   * @param ids 待删除的主键列表
   * @param rows 待删除的行数据
   * @param onDeleted 请求成功后、触发业务回调前执行，用于关闭确认弹窗
   * @returns 删除成功返回 true，检查不通过或请求失败返回 false 以便保留弹层
   */
  async function removeSelected(ids: string[], rows: TRow[], onDeleted?: () => void) {
    try {
      if (options.beforeDeleteSelected) {
        const allow = await options.beforeDeleteSelected(ids)

        if (allow === false) {
          return false
        }
      }
      await options.api(ids, rows)
      toast.success(t('common.deleteSuccess'))
      onDeleted?.()
      await options.onSuccess?.({ ids })
      return true
    }
    catch (error) {
      toastRequestError(error)
      return false
    }
  }

  /** 提交确认弹窗，按当前模式执行单条或批量删除 */
  async function confirmDialog() {
    const target = row.value

    if (target) {
      // 检查和请求耗时不可控，提交期间锁定确认按钮
      startSubmit()
      try {
        if (await removeRow(target, hideDialog)) {
          row.value = null
        }
      }
      finally {
        stopSubmit()
      }
      return
    }

    if (pendingIds.value.length === 0) {
      hideDialog()
      return
    }

    const ids = pendingIds.value

    const rows = pendingRows.value

    startSubmit()
    try {
      await removeSelected(ids, rows, () => {
        hideDialog()
        pendingIds.value = []
        pendingRows.value = []
      })
    }
    finally {
      stopSubmit()
    }
  }

  /**
   * 生成指定行的气泡确认上下文
   * @param target 待删除的目标行
   * @returns 供气泡确认组件读取文案与提交动作的上下文
   */
  function rowPopover(target: TRow): ConfirmPopoverContext {
    return {
      message: () => options.message?.(target) ?? '',
      onConfirm: () => removeRow(target),
    }
  }

  /** 批量删除当前勾选行的气泡确认上下文，确认时即时读取最新勾选主键 */
  const selectedPopover: ConfirmPopoverContext = {
    message: () => options.selectedMessage?.((options.selectedIds?.() ?? []).length) ?? '',
    onConfirm: async () => {
      const ids = options.selectedIds?.() ?? []

      if (ids.length === 0)
        return true

      return removeSelected(ids, pickSelectedRows(ids))
    },
  }

  return {
    dialog: {
      open: dialogOpen,
      message: dialogMessage,
      submitting,
      confirm: confirmDialog,
      close: hideDialog,
    },
    row,
    rowPopover,
    selectedPopover,
    handleOpenDialog,
    handleOpenSelectedDialog,
  }
}

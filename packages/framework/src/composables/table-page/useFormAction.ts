import type { Ref, ShallowRef } from 'vue'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/** 表单弹层的界面载体类型 */
export type FormOverlayCarrier = 'sheet' | 'dialog'

/** 新增与编辑表单动作的配置 */
export interface FormActionOptions<TRow, TForm, TExtras = void> {
  /** 界面载体：`sheet` 为侧边抽屉（默认），`dialog` 为居中弹窗 */
  carrier?: FormOverlayCarrier
  /** 新增接口，`extras` 用于传入表单外的附带参数 */
  create: (value: TForm, extras: TExtras) => Promise<unknown>
  /** 编辑接口，传入原始行与表单值 */
  update: (row: TRow, value: TForm, extras: TExtras) => Promise<unknown>
  /** 保存并关闭弹层后执行 */
  onSuccess?: () => Promise<void> | void
}

/** 抽屉和弹窗共用的表单状态与提交流程 */
export interface FormActionCore<TRow, TForm, TExtras = void> {
  /** 弹层开关状态 */
  open: Ref<boolean>
  /** 提交中标志，用来防止重复提交 */
  submitting: Ref<boolean>
  /** 当前模式（create / edit） */
  mode: Ref<OperateMode>
  /** 编辑模式下的原始行数据，新增时为 `null` */
  row: ShallowRef<Nullable<TRow>>
  /** 树形结构新增或编辑时的父节点，普通列表始终为 `null` */
  parent: ShallowRef<Nullable<TRow>>
  /** 记录本次打开快照；弹层关闭或重新打开后返回 `false` */
  captureOpen: () => () => boolean
  /** 表单提交入口；`TExtras` 为 `void` 时第二个参数可省略 */
  handleSubmit: (value: TForm, extras: TExtras) => Promise<void>
}

/** 侧边抽屉载体的表单操作集合 */
export interface FormSheetAction<TRow, TForm, TExtras = void> extends FormActionCore<TRow, TForm, TExtras> {
  /** 打开新增抽屉，树形列表可传入父节点 */
  handleOpenCreateSheet: (parent?: Nullable<TRow>) => void
  /** 打开编辑抽屉，树形列表可同时传入父节点 */
  handleOpenEditSheet: (target: TRow, parent?: Nullable<TRow>) => void
  /** 先拉取最新详情再打开编辑抽屉；连续点击只采用最后一次结果 */
  handleOpenEditSheetAfterFetch: <TDetail>(
    fetchDetail: () => Promise<TDetail>,
    apply: (detail: TDetail) => void,
  ) => Promise<TDetail | undefined>
  /** 关闭表单抽屉 */
  handleCloseSheet: () => void
}

/** 居中弹窗载体的表单操作集合 */
export interface FormDialogAction<TRow, TForm, TExtras = void> extends FormActionCore<TRow, TForm, TExtras> {
  /** 打开新增弹窗，树形列表可传入父节点 */
  handleOpenCreateDialog: (parent?: Nullable<TRow>) => void
  /** 打开编辑弹窗，树形列表可同时传入父节点 */
  handleOpenEditDialog: (target: TRow, parent?: Nullable<TRow>) => void
  /** 先拉取最新详情再打开编辑弹窗；连续点击只采用最后一次结果 */
  handleOpenEditDialogAfterFetch: <TDetail>(
    fetchDetail: () => Promise<TDetail>,
    apply: (detail: TDetail) => void,
  ) => Promise<TDetail | undefined>
  /** 关闭表单弹窗 */
  handleCloseDialog: () => void
}

/** 按载体收窄后的表单动作类型，默认按侧边抽屉处理 */
export type FormAction<
  TRow,
  TForm,
  TExtras = void,
  TCarrier extends FormOverlayCarrier = 'sheet',
> = TCarrier extends 'dialog'
  ? FormDialogAction<TRow, TForm, TExtras>
  : FormSheetAction<TRow, TForm, TExtras>

/**
 * 封装表格新增与编辑表单的开关、模式切换、详情并发保护与提交流程
 * @param options 载体类型、新增/编辑接口与保存成功回调
 * @returns 对应载体（`sheet` 或 `dialog`）的开关状态与交互方法
 */
export function useFormAction<TRow, TForm, TExtras = void>(
  options: FormActionOptions<TRow, TForm, TExtras> & { carrier: 'dialog' },
): FormDialogAction<TRow, TForm, TExtras>
export function useFormAction<TRow, TForm, TExtras = void>(
  options: FormActionOptions<TRow, TForm, TExtras> & { carrier?: 'sheet' },
): FormSheetAction<TRow, TForm, TExtras>
export function useFormAction<TRow, TForm, TExtras = void>(
  options: FormActionOptions<TRow, TForm, TExtras>,
): FormSheetAction<TRow, TForm, TExtras> | FormDialogAction<TRow, TForm, TExtras>
export function useFormAction<TRow, TForm, TExtras = void>(
  options: FormActionOptions<TRow, TForm, TExtras>,
): FormSheetAction<TRow, TForm, TExtras> | FormDialogAction<TRow, TForm, TExtras> {
  const { t } = useI18n()

  /** 表单弹层的开关状态 */
  const { state: open, setTrue: show, setFalse: hide } = useBoolean()

  /** 新增或更新请求的提交状态 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 当前处于新增还是编辑模式 */
  const mode = ref<OperateMode>('create')

  /** 编辑模式下的原始行数据；用 shallowRef 保留原始行泛型，避免深层解包告警 */
  const row = shallowRef<Nullable<TRow>>(null)

  /** 树形场景下的父节点记录 */
  const parent = shallowRef<Nullable<TRow>>(null)

  /** 编辑前拉取详情的竞态保护，连续点击只保留最后一次 */
  const detailGuard = useRaceGuard()

  // 记录打开代数，防止旧提交返回时误关新打开的弹层
  let openGeneration = 0

  /**
   * 切到新增模式并显示表单弹层
   * @param p 树形数据的父节点，普通列表省略
   */
  function handleOpenCreate(p: Nullable<TRow> = null) {
    detailGuard.invalidate()
    openGeneration += 1
    stopSubmit()
    mode.value = 'create'
    row.value = null
    parent.value = p
    show()
  }

  /**
   * 切到编辑模式并显示表单弹层
   * @param target 待编辑的记录
   * @param p 树形数据的父节点，普通列表省略
   */
  function handleOpenEdit(target: TRow, p: Nullable<TRow> = null) {
    openGeneration += 1
    stopSubmit()
    mode.value = 'edit'
    row.value = target
    parent.value = p
    show()
  }

  /**
   * 读取最新详情后打开编辑弹层，失败时弹出提示，过期请求直接丢弃
   * @param fetchDetail 拉取详情的请求
   * @param apply 拿到详情后打开或填充表单的回调
   * @returns 成功时返回详情，失败或被新点击覆盖时返回 undefined
   */
  function handleOpenEditAfterFetch<TDetail>(
    fetchDetail: () => Promise<TDetail>,
    apply: (detail: TDetail) => void,
  ): Promise<TDetail | undefined> {
    return detailGuard.run(async (isStale) => {
      try {
        const detail = await fetchDetail()

        if (isStale()) {
          return undefined
        }
        apply(detail)
        return detail
      }
      catch (error) {
        if (!isStale()) {
          toastRequestError(error)
        }
        return undefined
      }
    })
  }

  /**
   * 生成弹层打开期检查函数，供打开后异步回填数据时核对状态
   * @returns 仍处于同一次打开状态时返回 true
   */
  function captureOpen(): () => boolean {
    const generation = openGeneration

    return () => open.value && generation === openGeneration
  }

  /**
   * 按当前模式提交新增或编辑请求，成功后关闭弹层并刷新调用方
   * @param value 校验通过后的表单值
   * @param extras 表单外的附加参数
   */
  async function handleSubmit(value: TForm, extras: TExtras) {
    const generation = openGeneration

    startSubmit()
    try {
      if (mode.value === 'create') {
        await options.create(value, extras)
        toast.success(t('common.createSuccess'))
      }
      else {
        const editingRow = row.value

        if (!editingRow) {
          toast.error(t('http.operationFailed'))
          return
        }
        await options.update(editingRow, value, extras)
        toast.success(t('common.updateSuccess'))
      }

      if (generation === openGeneration) {
        hide()
      }
      await options.onSuccess?.()
    }
    finally {
      if (generation === openGeneration) {
        stopSubmit()
      }
    }
  }

  if (options.carrier === 'dialog') {
    return {
      open,
      submitting,
      mode,
      row,
      parent,
      handleOpenCreateDialog: handleOpenCreate,
      handleOpenEditDialog: handleOpenEdit,
      handleOpenEditDialogAfterFetch: handleOpenEditAfterFetch,
      captureOpen,
      handleCloseDialog: hide,
      handleSubmit,
    }
  }

  return {
    open,
    submitting,
    mode,
    row,
    parent,
    handleOpenCreateSheet: handleOpenCreate,
    handleOpenEditSheet: handleOpenEdit,
    handleOpenEditSheetAfterFetch: handleOpenEditAfterFetch,
    captureOpen,
    handleCloseSheet: hide,
    handleSubmit,
  }
}

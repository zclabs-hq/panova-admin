import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** 三种表单弹窗共用的文案配置 */
interface OverlayTextProps {
  title?: string
  description?: string
  okText?: string
  cancelText?: string
}

/** 表单抽屉和表单弹窗共用的配置 */
interface FormOverlayProps extends OverlayTextProps {
  open: boolean
  loading?: boolean
  okDisabled?: boolean
}

interface FormOverlayEmit {
  (e: 'update:open', value: boolean): void
  (e: 'submit'): void
  (e: 'cancel'): void
}

/**
 * 没有说明文字时使用标题，保证屏幕阅读器能读到内容
 * 没有按钮文案时使用全局默认文案
 *
 * @param props 组件接收到的属性
 * @returns 弹窗最终显示的说明、取消按钮和确认按钮文案
 */
export function useOverlayTexts(props: OverlayTextProps) {
  const { t } = useI18n()

  // 调用方传空字符串也按未配置处理：说明退回标题，按钮文案退回通用翻译
  const description = computed(() => props.description || (props.title ?? ''))

  const cancelText = computed(() => props.cancelText || t('common.cancel'))

  const okText = computed(() => props.okText || t('common.confirm'))

  return { description, cancelText, okText }
}

/**
 * 为表单抽屉和弹窗提供受控开关、公共文案及提交保护
 *
 * @param props 组件接收到的属性
 * @param emit 向父组件发送事件的方法
 * @returns 弹窗文案、开关状态以及提交和取消方法
 */
export function useFormOverlay(props: FormOverlayProps, emit: FormOverlayEmit) {
  /** 标题说明和按钮默认文案由弹层共用逻辑解析 */
  const texts = useOverlayTexts(props)

  /** 弹层开关由调用方控制，内部仅转发更新事件 */
  const openModel = computed({
    get: () => props.open,
    set: (value: boolean) => emit('update:open', value),
  })

  /** 通知调用方取消表单操作并关闭弹层 */
  function handleCancel() {
    emit('cancel')
    emit('update:open', false)
  }

  /** 在允许提交时通知调用方执行表单提交 */
  function handleSubmit() {
    if (props.loading || props.okDisabled) {
      return
    }
    emit('submit')
  }

  return {
    ...texts,
    openModel,
    handleCancel,
    handleSubmit,
  }
}

/**
 * 弹窗宽度预设：`sm` / `md` / `lg` 为组件内相对宽度档位，默认 `md`，同档位抽屉基准宽度大于弹窗
 */
export type FormDialogWidth = 'sm' | 'md' | 'lg' | 'xl' | '2xl'

/**
 * 抽屉宽度预设：`sm` / `md` / `lg` 为组件内相对宽度档位，默认 `md`，同档位抽屉基准宽度大于弹窗
 */
export type FormSheetWidth = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'

/** 抽屉和弹窗共用的头部、底部样式 */
export const OVERLAY_HEADER_CLASS = 'shrink-0 border-b p-base text-left'

/** 取消与确认按钮共用的底部布局 */
export const OVERLAY_FOOTER_CLASS = 'shrink-0 flex-row items-center justify-end gap-tight border-t p-base'

/** 弹窗容器共用的最大视口高度 */
export const OVERLAY_MAX_HEIGHT_CLASS = 'max-h-[85vh]'

/**
 * 对话框宽度预设对应的容器样式；`sm` / `md` / `lg` 为组件内相对宽度档位，默认 `md`，抽屉基准宽度高于弹窗
 */
export const DIALOG_WIDTH_CLASS: Record<FormDialogWidth, string> = {
  'sm': 'sm:max-w-105',
  'md': 'sm:max-w-140',
  'lg': 'sm:max-w-180',
  'xl': 'sm:max-w-230',
  // 最宽的一档接近常见笔记本屏宽，窄屏时两侧留出与抽屉相同的边距，不贴边
  '2xl': 'sm:max-w-[min(90rem,calc(100vw-var(--spacing-shell)))]',
}

/**
 * 抽屉宽度预设对应的响应式样式；`sm` / `md` / `lg` 为组件内相对宽度档位，默认 `md`，抽屉基准宽度高于弹窗
 */
export const SHEET_WIDTH_CLASS: Record<FormSheetWidth, string> = {
  'sm': 'w-150! max-w-viewport-shell!',
  'md': 'w-180! max-w-viewport-shell!',
  'lg': 'w-240! max-w-viewport-shell!',
  'xl': 'w-300! max-w-viewport-shell!',
  '2xl': 'w-[min(90vw,96rem)]! max-w-none!',
  'full': 'w-[calc(100vw-var(--spacing-shell))]! max-w-none!',
}

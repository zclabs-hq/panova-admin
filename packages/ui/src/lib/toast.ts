import type { ExternalToast, ToasterProps } from 'vue-sonner'
import { toast as sonnerToast } from 'vue-sonner'

/** 消息提示的可选配置 */
export type ToastOptions = ExternalToast

/** 支持的消息提示类型 */
type ToastType = Exclude<
  keyof typeof sonnerToast,
  'custom' | 'promise' | 'dismiss' | 'getToasts' | 'getHistory'
>

/** 消息提示组件的全局配置 */
export const TOASTER_PROPS: Readonly<ToasterProps> = Object.freeze({
  expand: false,
  closeButton: true,
  richColors: false,
  position: 'top-center',
  closeButtonPosition: 'top-right',
  duration: 3000,
})

/** 错误文案通常比成功提示长，停留时间单独放宽 */
const ERROR_TOAST_DURATION = 6000

/**
 * 为每种消息类型生成调用函数
 * @param type 消息提示类型，如 success、error
 * @param defaults 该类型的默认配置，调用时传入的配置优先
 * @returns 接收文案与可选配置的提示函数
 */
function createToast(type: ToastType, defaults?: ToastOptions) {
  return (message: string, options?: ToastOptions) => sonnerToast[type](message, {
    ...defaults,
    ...options,
  })
}

/** 全局消息提示入口 */
export const toast = {
  success: createToast('success'),
  error: createToast('error', { duration: ERROR_TOAST_DURATION }),
  warning: createToast('warning'),
  info: createToast('info'),
  loading: createToast('loading'),
  message: createToast('message'),
  /** 使用 Vue 组件渲染通知内容 */
  custom: sonnerToast.custom,
  /** 根据 `Promise` 结果自动切换处理中、成功和失败文案 */
  promise: sonnerToast.promise,
  /** 关闭指定 ID 的消息；不传 ID 时关闭全部消息 */
  dismiss: sonnerToast.dismiss,
}

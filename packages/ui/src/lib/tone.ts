/**
 * 徽标与语义色调，名称与主题配色的颜色 token 一致，见 docs/conventions/color-themes.md 的「颜色职责」
 */

import type { Component } from 'vue'
import { CircleCheck, CircleX, Info, TriangleExclamationPoint } from '@lucide/vue'
import { mapValues } from 'es-toolkit'

/** 徽标的基础样式，配色另取 `TONE_CLASS` 或字典的 `colorClass` */
export const BADGE_BASE_CLASS = 'row-inline gap-1 rounded-full px-tight py-0.5 text-xs font-medium'

/**
 * 语义色调，名称与主题配色的颜色 token 一致，见 docs/conventions/color-themes.md 的「颜色职责」
 * 四种状态色固定不随主题变化，primary 跟随主题主色；字典项 extra 的 `color` 也只写这些名称
 */
export type Tone = 'primary' | 'success' | 'info' | 'warning' | 'destructive' | 'muted'

/** 一种色调在徽标、文字和圆点上的样式；四种状态色另带图标，只在色弱模式下显示 */
export interface ToneStyle {
  badge: string
  text: string
  dot: string
  icon?: Component
}

/** 各色调的样式；状态色的浅底用主题派生的 `*-subtle` token，主色没有派生浅底，按同样的 10% 透明度写 */
export const TONE_STYLES: Readonly<Record<Tone, ToneStyle>> = Object.freeze({
  primary: {
    badge: 'bg-primary/10 text-primary',
    text: 'text-primary',
    dot: 'bg-primary',
  },
  success: {
    badge: 'bg-success-subtle text-success',
    text: 'text-success',
    dot: 'bg-success',
    icon: CircleCheck,
  },
  info: {
    badge: 'bg-info-subtle text-info',
    text: 'text-info',
    dot: 'bg-info',
    icon: Info,
  },
  warning: {
    badge: 'bg-warning-subtle text-warning',
    text: 'text-warning',
    dot: 'bg-warning',
    icon: TriangleExclamationPoint,
  },
  destructive: {
    badge: 'bg-destructive-subtle text-destructive',
    text: 'text-destructive',
    dot: 'bg-destructive',
    icon: CircleX,
  },
  muted: {
    badge: 'bg-muted text-muted-foreground',
    text: 'text-muted-foreground',
    dot: 'bg-muted-foreground',
  },
})

/** 各色调的徽标配色，与 `BADGE_BASE_CLASS` 组合；不走字典的状态、审批标记和通知直接取用 */
export const TONE_CLASS: Readonly<Record<Tone, string>> = Object.freeze(mapValues(TONE_STYLES, style => style.badge))

/**
 * 判断颜色名是否是已定义的色调
 * @param color 颜色名
 * @returns 是 `Tone` 之一时返回 true
 */
function isTone(color: string): color is Tone {
  return Object.hasOwn(TONE_STYLES, color)
}

/** 全部色调，顺序同 `TONE_STYLES`；字典项表单的颜色下拉按这个顺序列出 */
export const TONES: readonly Tone[] = Object.freeze(Object.keys(TONE_STYLES).filter(isTone))

/**
 * 按颜色名取色调样式，用于字典项 extra 里配置的 `color`
 * @param color 颜色名，允许为空
 * @returns 对应色调的样式；未配置或不是已定义的色调时为 muted
 */
export function getToneStyle(color: Nullish<string>): ToneStyle {
  return color && isTone(color)
    ? TONE_STYLES[color]
    : TONE_STYLES.muted
}

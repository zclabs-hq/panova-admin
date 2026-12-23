import type { ColorSchemeMeta } from './color-schemes'
import { COLOR_SCHEMES } from './color-schemes'

export { COLOR_SCHEME_CLASSES, COLOR_SCHEMES, DEFAULT_COLOR_SCHEME } from './color-schemes'
export type { ColorSchemeMeta } from './color-schemes'

/** 配色目录在 color-schemes.ts 手工维护；尺寸、圆角与应用侧查询统一在此提供 */

/** 应用尺寸元数据 */
interface AppSizeMeta {
  value: App.AppSize
  /** 对应 `html.size-*` 的基础字号 */
  px: number
  /** 控件实际高度，计算方式为 `px × 0.25 × 8` */
  controlPx: number
  labelKey: string
}

/** 圆角预设元数据 */
interface RadiusMeta {
  value: App.RadiusPreset
  labelKey: string
}

/**
 * 按当前配色标识查询目录，未知值使用内置默认方案
 * @param value 待校验的持久化主题模式
 */
export function getColorScheme(value: App.ColorScheme): ColorSchemeMeta {
  return COLOR_SCHEMES.find(scheme => scheme.value === value) ?? COLOR_SCHEMES[0]!
}

/** 应用尺寸选项；控件高度 `controlPx = px × 0.25 × 8` */
export const APP_SIZES: ReadonlyArray<AppSizeMeta> = [
  {
    value: 'xs',
    px: 12,
    controlPx: 24,
    labelKey: 'size.xs',
  },
  {
    value: 'sm',
    px: 13,
    controlPx: 26,
    labelKey: 'size.sm',
  },
  {
    value: 'md',
    px: 14,
    controlPx: 28,
    labelKey: 'size.md',
  },
  {
    value: 'lg',
    px: 16,
    controlPx: 32,
    labelKey: 'size.lg',
  },
  {
    value: 'xl',
    px: 18,
    controlPx: 36,
    labelKey: 'size.xl',
  },
]

/** 标准档界面尺寸，未知值回退到这一档 */
const DEFAULT_APP_SIZE = APP_SIZES.find(size => size.value === 'md')!

/**
 * 按界面尺寸标识查询元数据，未知值回退到标准档
 * @param value 持久化的界面尺寸
 */
export function getAppSize(value: App.AppSize): AppSizeMeta {
  return APP_SIZES.find(size => size.value === value) ?? DEFAULT_APP_SIZE
}

/** 圆角预设（rem） */
export const RADIUS_OPTIONS: ReadonlyArray<RadiusMeta> = [
  { value: 0, labelKey: 'radius.sharp' },
  { value: 0.3, labelKey: 'radius.restrained' },
  { value: 0.5, labelKey: 'radius.balanced' },
  { value: 0.625, labelKey: 'radius.soft' },
  { value: 0.75, labelKey: 'radius.modern' },
  { value: 1, labelKey: 'radius.round' },
]

/** 全部界面尺寸在 `<html>` 上对应的类名，切换尺寸时先整体移除 */
export const APP_SIZE_CLASSES = APP_SIZES.map(size => `size-${size.value}`)

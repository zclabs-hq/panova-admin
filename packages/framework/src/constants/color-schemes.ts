/** 配色方案元信息；方案列表与 styles/colors.css 的 .scheme-* 类一一对应，增删时同步修改 */
export interface ColorSchemeMeta {
  value: App.ColorScheme
  name: string
  labelKey: string
  /** 配色来源标识，同时用于主题 CSS 类名 */
  preset: string
}

/** 内置默认方案；恢复个人默认时仍以服务端继承结果为准 */
export const DEFAULT_COLOR_SCHEME: App.ColorScheme = 'classic'

/** 内置配色方案及其预览色板，顺序与偏好选择器一致 */
export const COLOR_SCHEMES: ReadonlyArray<ColorSchemeMeta> = [
  {
    value: 'classic',
    preset: 'classic-blue',
    name: 'Classic Blue',
    labelKey: 'color.classic',
  },
  {
    value: 'slate',
    preset: 'clean-slate',
    name: 'Clean Slate',
    labelKey: 'color.slate',
  },
  {
    value: 'neutral',
    preset: 'vercel',
    name: 'Vercel',
    labelKey: 'color.neutral',
  },
  {
    value: 'blue',
    preset: 'modern-minimal',
    name: 'Modern Minimal',
    labelKey: 'color.blue',
  },
  {
    value: 'violet',
    preset: 'violet-bloom',
    name: 'Violet Bloom',
    labelKey: 'color.violet',
  },
  {
    value: 'rose',
    preset: 'quantum-rose',
    name: 'Quantum Rose',
    labelKey: 'color.rose',
  },
  {
    value: 'red',
    preset: 'elegant-luxury',
    name: 'Elegant Luxury',
    labelKey: 'color.red',
  },
  {
    value: 'orange',
    preset: 'claude',
    name: 'Claude',
    labelKey: 'color.orange',
  },
  {
    value: 'yellow',
    preset: 'amber-minimal',
    name: 'Amber Minimal',
    labelKey: 'color.yellow',
  },
  {
    value: 'stone',
    preset: 'caffeine',
    name: 'Caffeine',
    labelKey: 'color.stone',
  },
  {
    value: 'green',
    preset: 'nature',
    name: 'Nature',
    labelKey: 'color.green',
  },
  {
    value: 'olive',
    preset: 'kodama-grove',
    name: 'Kodama Grove',
    labelKey: 'color.olive',
  },
  {
    value: 'teal',
    preset: 'ocean-breeze',
    name: 'Ocean Breeze',
    labelKey: 'color.teal',
  },
]

/** 全部配色在 `<html>` 上对应的类名，切换配色时先整体移除 */
export const COLOR_SCHEME_CLASSES = COLOR_SCHEMES.map(scheme => `scheme-${scheme.preset}`)

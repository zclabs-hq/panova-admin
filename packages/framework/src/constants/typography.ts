/** 常见本机字体名称，仅用于选择，不下载字体文件 */
export const LOCAL_FONT_FAMILIES: readonly string[] = [
  'PingFang SC',
  'Microsoft YaHei',
  'SimSun',
  'Segoe UI',
  'Arial',
  'Noto Sans SC',
]

/** 字重方案的名称，实际字重由 globals.css 的主题变量维护 */
export const FONT_WEIGHT_MODES: ReadonlyArray<{ value: App.FontWeightMode, labelKey: string }> = [
  { value: 'standard', labelKey: 'preferences.fontWeightStandard' },
  { value: 'heavier', labelKey: 'preferences.fontWeightHeavier' },
]

/** 只允许字体名称，拒绝夹带的 CSS 样式片段，规则与后端一致 */
const FONT_FAMILY_PATTERN = /^[\p{L}\p{M}\p{N}._()+-][\p{L}\p{M}\p{N} ._()+-]{0,99}$/u

/**
 * 判断字体名称是否可保存并安全用于样式
 * @param value 字体族名称
 * @returns 是否为支持的名称格式
 */
export function isFontFamily(value: unknown): value is string {
  return typeof value === 'string' && FONT_FAMILY_PATTERN.test(value)
}

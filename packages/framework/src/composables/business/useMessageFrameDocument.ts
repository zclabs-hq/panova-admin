import type { MaybeRefOrGetter } from 'vue'
import { useThemeSignature } from '@panova/framework/composables/useTheme'
import { computed, toValue } from 'vue'

// 站内信和公告正文放进不能执行脚本的 iframe 显示，样式跟随系统主题，链接在新窗口打开

/**
 * 读取页面当前主题，让 iframe 内的字体、颜色和深浅模式与页面一致
 *
 * @param flush 正文不留内边距，iframe 无边框时与外部文字左缘对齐
 * @returns 写入 iframe 的样式
 */
function readFrameStyle(flush: boolean) {
  const root = getComputedStyle(document.documentElement)

  /**
   * 读取主题变量
   * @param name 变量名，如 --primary
   * @returns 变量值
   */
  const color = (name: string) => root.getPropertyValue(name).trim()

  // 根字号即 1rem，随应用字号缩放；内边距等于 p-base，与详情头部左缘对齐
  const rem = root.fontSize || '14px'

  // iframe 独立于外层样式，复制当前字体和字重层级
  const body = getComputedStyle(document.body)

  return [
    `:root{color-scheme:${root.colorScheme || 'light'}}`,
    `body{margin:0;padding:${flush ? 0 : rem};background:transparent;color:${color('--foreground')};font-family:${body.fontFamily};font-weight:${body.fontWeight};font-size:${rem};line-height:1.7;word-break:break-word}`,
    `h2,h3,th{font-weight:${root.getPropertyValue('--font-weight-semibold').trim() || '600'}}`,
    `b,strong{font-weight:${root.getPropertyValue('--font-weight-bold').trim() || '700'}}`,
    `a{color:${color('--primary')}}`,
    'p{margin:0 0 .5em}h2,h3{margin:.75em 0 .25em}ul,ol{padding-left:1.25em}img{max-width:100%}',
    `blockquote{margin:.5em 0;padding-left:.75em;border-left:3px solid ${color('--border')};color:${color('--muted-foreground')}}`,
    `table{border-collapse:collapse}th,td{padding:4px 8px;border:1px solid ${color('--border')}}`,
  ].join('')
}

/** iframe 的沙箱权限：不执行脚本，只允许在新窗口打开链接 */
export const MESSAGE_FRAME_SANDBOX = 'allow-same-origin allow-popups allow-popups-to-escape-sandbox'

/**
 * 把后端已清理的 HTML 正文包装成 iframe 文档
 *
 * @param html 正文 HTML
 * @param options 显示选项
 * @param options.flush 正文不留内边距，用于不带边框的 iframe
 * @returns 完整的 HTML 文档
 */
function buildMessageFrameDocument(html: string, options: { flush?: boolean } = {}): string {
  return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>${readFrameStyle(options.flush ?? false)}</style></head><body>${html}</body></html>`
}

/**
 * 站内信和公告正文的 iframe 文档，切换主题、尺寸、字体或字重后重新生成
 *
 * @param html 后端已清理的正文 HTML
 * @param options 显示选项
 * @param options.flush 正文不留内边距，用于不带边框的 iframe
 * @returns iframe 的 srcdoc
 */
export function useMessageFrameDocument(html: MaybeRefOrGetter<Nullish<string>>, options: { flush?: boolean } = {}) {
  /** 当前外观，变化后重新读取主题变量 */
  const themeSignature = useThemeSignature()

  return computed(() => {
    void themeSignature.value
    return buildMessageFrameDocument(toValue(html) ?? '', options)
  })
}

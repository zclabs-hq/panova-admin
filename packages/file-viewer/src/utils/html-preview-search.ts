import type { FileViewerSearchMatch, FileViewerSearchOptions, FileViewerSearchProvider } from '@file-viewer/core'
import { createEmptyFileViewerSearchState, DEFAULT_FILE_VIEWER_SEARCH_MAX_MATCHES, findFileViewerSearchProvider, findFileViewerZoomProvider, registerFileViewerSearchProvider, unregisterFileViewerSearchProvider } from '@file-viewer/core'
import { escapeRegExp } from 'es-toolkit'
import htmlStyles from './html-preview.css?inline'

/** 搜索词可跨行内节点，段落和单元格分别匹配 */
const BLOCKS = 'address,article,aside,blockquote,br,dd,div,dl,dt,fieldset,figcaption,figure,footer,h1,h2,h3,h4,h5,h6,header,hr,li,main,nav,ol,p,pre,section,table,td,th,ul'

/** 正文之外的样式、控件及隐藏内容不参与匹配 */
const EXCLUDED = 'script,style,noscript,template,[hidden],[aria-hidden="true"],input,textarea,select'

/**
 * 在过滤过的正文副本中高亮匹配项，保留行内样式和表格结构
 * @param doc 预览器已过滤并设置内容安全策略的文档副本
 * @param query 搜索词
 * @param options 预览器的大小写、整词和数量限制
 */
function markMatches(doc: Document, query: string, options: FileViewerSearchOptions) {
  const pattern = escapeRegExp(query)

  const expression = new RegExp(options.wholeWord
    ? `\\b${pattern}\\b`
    : pattern, options.caseSensitive ? 'g' : 'gi')

  const limit = options.maxMatches ?? DEFAULT_FILE_VIEWER_SEARCH_MAX_MATCHES

  const matches: FileViewerSearchMatch[] = []

  const prefix = `panova-match-${crypto.getRandomValues(new Uint32Array(2)).join('-')}`

  const nodes: Text[] = []

  /** 同一段内先按完整文本匹配，再把每个匹配项定位到原来的文本节点 */
  function flush() {
    // 1. 拼接本段文本，保留原节点以便按匹配位置切分
    const text = nodes.map(node => node.data).join('')

    const segments = nodes.splice(0)

    let segment = 0
    let offset = 0
    for (const match of text.matchAll(expression)) {
      if (matches.length >= limit)
        break

      const id = `${prefix}-${matches.length}`

      matches.push({
        id,
        index: matches.length,
        text: match[0],
        anchor: null,
      })

      let start = match.index

      const end = start + match[0].length

      // 2. 匹配文字可能跨多个文本节点，逐段标记并将定位锚点放在第一段
      while (start < end) {
        const node = segments[segment]!

        const next = offset + node.length

        if (next <= start) {
          offset = next
          segment++
          continue
        }

        const part = node.splitText(start - offset)

        const rest = part.splitText(Math.min(next, end) - start)

        const mark = doc.createElement('mark')

        if (start === match.index)
          mark.id = id
        mark.dataset.panovaMatch = id
        part.replaceWith(mark)
        mark.append(part)
        start = Math.min(next, end)

        // 保留切分后的文字和起点，供同一文本节点中的下一个匹配项使用
        segments[segment] = rest
        offset = start
      }
    }
  }

  /**
   * 按文档顺序读取可搜索的正文
   * @param node 当前节点
   */
  function visit(node: Node) {
    // 1. 达到匹配上限时停止遍历；文本节点直接收集，非正文或不可见元素跳过
    if (matches.length >= limit)
      return
    if (node instanceof Text) {
      if (node.length)
        nodes.push(node)
      return
    }
    if (!(node instanceof HTMLElement) || node.matches(EXCLUDED) || node.style.display === 'none' || node.style.visibility === 'hidden')
      return

    // 2. 进入块级节点前先结算前一段累积的行内文本
    const boundary = node.matches(BLOCKS)

    if (boundary && nodes.length)
      flush()

    // 3. 递归遍历子节点（高亮会切分文本并改变子节点，遍历前先复制当前节点列表），离开块级节点时结算本段
    Array.from(node.childNodes).forEach(visit)

    if (boundary && nodes.length)
      flush()
  }

  visit(doc.body)
  if (nodes.length)
    flush()
  return matches
}

/**
 * 为 HTML 页注册正文搜索，高亮副本和原预览都在禁用脚本的沙箱内显示
 * @param frame 原生渲染器的静态预览框
 * @param refresh 在页面和源码之间切换后同步工具栏中的搜索词
 * @returns 预览卸载时的清理操作
 */
export function bindHtmlPreviewSearch(frame: HTMLIFrameElement, refresh: () => void) {
  const root = frame.parentElement!

  const css = document.createElement('style')

  css.textContent = htmlStyles
  root.prepend(css)

  const state = createEmptyFileViewerSearchState()

  // 在预览副本中标记搜索结果，避免打印和导出的文件带上高亮
  const layer = document.createElement('div')

  layer.className = 'panova-html-search-layer'

  const surface = layer.attachShadow({ mode: 'open' })

  const size = new ResizeObserver(() => {
    layer.style.height = `${frame.offsetHeight}px`
  })

  let loadedFrame: HTMLIFrameElement | undefined

  /** 关闭搜索层，显示原件并释放高亮副本 */
  function clear() {
    loadedFrame = undefined
    layer.remove()
    surface.replaceChildren()
    size.disconnect()
    frame.inert = false
    frame.removeAttribute('aria-hidden')
    Object.assign(state, createEmptyFileViewerSearchState())
    return state
  }

  /**
   * 用页面锚点滚动到当前匹配项，首尾可循环
   * @param index 匹配项序号
   */
  function locate(index: number) {
    if (!state.total)
      return state
    state.currentIndex = (index + state.total) % state.total
    state.current = state.matches[state.currentIndex]!
    loadedFrame?.contentWindow?.location.replace(`about:srcdoc#${state.current.id}`)
    return state
  }

  const provider: FileViewerSearchProvider = {
    /**
     * 搜索过滤过的正文，并在副本中定位首个匹配项
     * @param query 工具栏中的搜索词
     * @param options 本次搜索的匹配规则
     */
    search(query, options = {}) {
      // 1. 清理上一轮高亮，解析当前正文并查找匹配项
      clear()
      state.query = query
      if (!query || !frame.srcdoc)
        return state

      const doc = new DOMParser().parseFromString(frame.srcdoc, 'text/html')

      state.matches = markMatches(doc, query, options)
      state.total = state.matches.length
      if (!state.total)
        return state

      // 2. 在独立的预览框内显示高亮，等副本加载后再定位首个匹配项
      const style = doc.createElement('style')

      style.textContent = `
        mark[data-panova-match] { background: Mark !important; color: MarkText !important; }
        mark[data-panova-match]:target { outline: 2px solid Highlight !important; scroll-margin-block: 3em; }
      `
      doc.head.append(style)

      const result = document.createElement('iframe')

      result.setAttribute('sandbox', '')
      result.referrerPolicy = 'no-referrer'
      result.title = frame.title
      result.style.cssText = 'display:block;width:100%;height:100%;border:0;background:white'
      result.addEventListener('load', () => {
        if (!result.isConnected)
          return
        loadedFrame = result
        locate(state.currentIndex)
      }, { once: true })
      result.srcdoc = `<!doctype html>${doc.documentElement.outerHTML}`
      surface.append(result)
      layer.style.height = `${frame.offsetHeight}px`
      frame.inert = true
      frame.setAttribute('aria-hidden', 'true')
      root.append(layer)
      size.observe(frame)
      return locate(0)
    },
    next: () => locate(state.currentIndex + 1),
    previous: () => locate(state.currentIndex - 1),
    clear,
    getState: () => state,
  }

  /** 源码使用预览器自带的代码搜索 */
  function syncView() {
    clear()
    if (frame.hidden) {
      unregisterFileViewerSearchProvider(root)
    }
    else {
      root.dataset.viewerSearchProvider = 'html-page'
      registerFileViewerSearchProvider(root, provider)
    }
  }

  syncView()

  const source = root.querySelector<HTMLElement>('.html-source-view')

  // 源码视图按需加载，等预览器准备好后再用同一个搜索词查找
  const sourceObserver = new MutationObserver(() => {
    if (findFileViewerZoomProvider(source) || findFileViewerSearchProvider(source)) {
      sourceObserver.disconnect()
      refresh()
    }
  })

  const observer = new MutationObserver(() => {
    sourceObserver.disconnect()
    syncView()
    if (frame.hidden && source && !findFileViewerZoomProvider(source) && !findFileViewerSearchProvider(source)) {
      sourceObserver.observe(source, { childList: true, subtree: true, attributes: true })
    }
    else {
      refresh()
    }
  })

  observer.observe(frame, {
    attributes: true,
    attributeFilter: ['hidden'],
  })

  return () => {
    observer.disconnect()
    sourceObserver.disconnect()
    css.remove()
    unregisterFileViewerSearchProvider(root)
    clear()
  }
}

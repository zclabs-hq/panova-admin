<script setup lang="ts">
import type { FileViewerOptions, FileViewerViewState, FileViewerViewStateProvider } from '@file-viewer/core'
import { createFileViewerTranslator, findFileViewerViewStateProvider, registerFileViewerAutoRendererPreset, waitForFileViewerPrintWindowReady } from '@file-viewer/core'
import { setDefaultFileViewerAssetBaseUrl } from '@file-viewer/core/assets'
import { FileViewer } from '@file-viewer/vue3'
import { Moon, Sun } from '@lucide/vue'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { Button } from '@panova/ui/components/ui/button'
import { computed, onBeforeUnmount, shallowRef, useId, useTemplateRef, watch, watchPostEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import pdfPreviewStyles from '../styles/pdf-preview.css?inline'
import { bindHtmlPreviewSearch } from '../utils/html-preview-search'
import FilePreviewToolbar from './FilePreviewToolbar.vue'
import '../styles/file-viewer.css'

// 按需加载对应格式的预览器，适配工作区明暗模式与 HTML 页签搜索
defineOptions({ name: 'FileViewerPreview' })

const props = withDefaults(defineProps<{
  /** 经业务接口授权读取的原件 */
  file: File
  /** 在有明确高度的容器中占满可用空间 */
  fill?: boolean
  /** 单据预览由外层提供打印和下载 */
  exportPreview?: boolean
  /** 单据预览允许查看填充后的 HTML 源码 */
  showHtmlSource?: boolean
  /** 外层工作区是否处于深色模式 */
  dark?: boolean
  /** 外层工作区传入的主题配色类名 */
  schemeClass?: string
}>(), {
  fill: false,
  exportPreview: false,
  showHtmlSource: false,
  dark: false,
  schemeClass: '',
})

const { locale, t } = useI18n()

/** 初次打开跟随外层明暗设置，预览器内仍可单独切换 */
const previewDark = shallowRef(props.dark)

/** 当前文件是否为 HTML */
const isHtml = computed(() => /\.html?$/i.test(props.file.name))

/** 当前文件是否为 PDF */
const isPdf = computed(() => /\.pdf$/i.test(props.file.name))

/** HTML 预览工具栏是否显示页面和源码页签 */
const showHtmlTabs = computed(() => isHtml.value && props.showHtmlSource)

/** 四种单据格式共用搜索和缩放工具栏 */
const hasDocumentToolbar = computed(() => isHtml.value || isPdf.value || /\.(?:xlsx|docx)$/i.test(props.file.name))

/** HTML 通过样式切换明暗，其他格式由 File Viewer 管理主题 */
const options = computed<FileViewerOptions>(() => ({
  locale: locale.value,
  theme: isHtml.value || !props.dark
    ? 'light'
    : 'dark',
  toolbar: {
    ...((isHtml.value || props.exportPreview) && { theme: false }),
    ...(props.exportPreview && { download: false, exportHtml: false, print: false }),
    ...(hasDocumentToolbar.value && { position: 'top', search: false, zoom: false }),
  },
  pdf: isPdf.value
    ? { toolbar: false }
    : undefined,
  text: isHtml.value && !showHtmlTabs.value
    ? { toolbar: false, htmlView: 'preview' }
    : undefined,
  ui: { density: 'compact' },
}))

/** 沿用预览器的语言文案 */
const viewerText = computed(() => createFileViewerTranslator({ locale: locale.value }))

/** 切换按钮显示将要进入的明暗模式 */
const themeToggleLabel = computed(() => viewerText.value(previewDark.value
  ? 'toolbar.themeToLight'
  : 'toolbar.themeToDark'))

/** 预览实例，切换页面和源码时用它重新搜索 */
const viewer = useTemplateRef<InstanceType<typeof FileViewer>>('viewer')

/** 主工具栏左侧用于放置 HTML 切换按钮的位置 */
const htmlToolbarSlot = useTemplateRef<HTMLElement>('htmlToolbarSlot')

/** 渲染器创建的 HTML 切换栏 */
const htmlToolbar = shallowRef<HTMLElement>()

/** 页面预览和源码共用的内容区 */
const htmlPanel = shallowRef<HTMLElement>()

/** HTML 正文所在的静态预览框 */
const htmlFrame = shallowRef<HTMLIFrameElement>()

/** PDF 页码、旋转和导航窗格状态 */
const pdfViewState = shallowRef<FileViewerViewState>()

/** PDF 渲染器的视图控制接口 */
const pdfViewProvider = shallowRef<FileViewerViewStateProvider>()

/** 已加载完成并可搜索的文件 */
const loadedFile = shallowRef<File>()

/** 其他格式由预览器判断是否支持打印 */
const viewerCanPrint = shallowRef(false)

/** HTML 打印使用净化后的正文，其他格式沿用各自的打印能力 */
const canPrint = computed(() => isHtml.value
  ? Boolean(htmlFrame.value?.srcdoc)
  : viewerCanPrint.value)

/** 预览失败时显示的提示 */
const error = shallowRef('')

let releaseSearch: (() => void) | undefined

let pdfToolbarStyle: HTMLStyleElement | undefined

let releasePdfViewState: (() => void) | undefined

/** 释放当前预览的工具栏和搜索状态 */
function detachPreview() {
  loadedFile.value = undefined
  htmlToolbar.value = undefined
  htmlPanel.value = undefined
  htmlFrame.value = undefined
  pdfViewState.value = undefined
  pdfViewProvider.value = undefined
  releasePdfViewState?.()
  releasePdfViewState = undefined
  pdfToolbarStyle?.remove()
  pdfToolbarStyle = undefined
  viewerCanPrint.value = false
  releaseSearch?.()
  releaseSearch = undefined
}

/** 同页多个预览实例分别释放各自注册的渲染器 */
const viewerId = useId()

/**
 * 将渲染器的切换按钮组成页签，沿用按钮原有的切换逻辑
 * @param toolbar 渲染器的切换栏
 * @param panel 页面预览与源码共用的内容区
 */
function bindHtmlTabs(toolbar: HTMLElement, panel: HTMLElement) {
  const preview = toolbar.querySelector<HTMLButtonElement>('[data-html-view="preview"]')

  const source = toolbar.querySelector<HTMLButtonElement>('[data-html-view="source"]')

  if (!preview || !source)
    return

  // 1. 给原有按钮加上页签角色，保留渲染器的点击事件
  const tabList = document.createElement('div')

  const tabs = { preview, source }

  const buttons = Object.values(tabs)

  tabList.className = 'panova-html-tab-list'
  tabList.setAttribute('role', 'tablist')
  tabList.setAttribute('aria-label', t('file.view'))
  panel.id = `${viewerId}-html-panel`
  panel.setAttribute('role', 'tabpanel')
  panel.tabIndex = 0
  buttons.forEach((tab) => {
    tab.id = `${viewerId}-html-${tab.dataset.htmlView}`
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-controls', panel.id)
  })
  toolbar.prepend(tabList)
  tabList.append(...buttons)

  /** 切换内容后更新选中标记和焦点顺序 */
  function syncSelection() {
    const active = panel.dataset.htmlView === 'source'
      ? tabs.source
      : tabs.preview

    panel.setAttribute('aria-labelledby', active.id)
    buttons.forEach((tab) => {
      tab.removeAttribute('aria-pressed')
      tab.setAttribute('aria-selected', String(tab === active))
      tab.tabIndex = tab === active
        ? 0
        : -1
    })
  }

  /**
   * 在两个页签之间移动焦点并切换内容
   * @param event 页签上的按键事件
   */
  function handleTabKeydown(event: KeyboardEvent) {
    let target: HTMLButtonElement

    switch (event.key) {
      case 'Home':
        target = tabs.preview
        break
      case 'End':
        target = tabs.source
        break
      case 'ArrowLeft':
      case 'ArrowRight':
        target = event.target === tabs.preview
          ? tabs.source
          : tabs.preview
        break
      default:
        return
    }

    event.preventDefault()
    target.focus()
    target.click()
  }

  // 2. 初始化选中页签，监听鼠标和键盘切换
  syncSelection()
  tabList.addEventListener('click', syncSelection)
  tabList.addEventListener('keydown', handleTabKeydown)

  // 3. 清理时移除监听，把按钮和选中状态交还给渲染器
  return () => {
    tabList.removeEventListener('click', syncSelection)
    tabList.removeEventListener('keydown', handleTabKeydown)

    const tabAttributes = [
      'id',
      'role',
      'aria-controls',
      'aria-selected',
      'tabindex',
    ]

    const panelAttributes = [
      'id',
      'role',
      'aria-labelledby',
      'tabindex',
    ]

    // 渲染器用 aria-pressed 表示当前视图，拆除页签时还原按钮状态
    buttons.forEach((tab) => {
      tab.setAttribute('aria-pressed', tab.getAttribute('aria-selected') ?? 'false')
      tabAttributes.forEach(attribute => tab.removeAttribute(attribute))
    })
    panelAttributes.forEach(attribute => panel.removeAttribute(attribute))
    tabList.replaceWith(...buttons)
  }
}

watchPostEffect((onCleanup) => {
  const slot = htmlToolbarSlot.value

  const toolbar = htmlToolbar.value

  const parent = toolbar?.parentElement

  if (!slot || !toolbar || !parent)
    return

  const releaseTabs = bindHtmlTabs(toolbar, parent)

  slot.append(toolbar)
  onCleanup(() => {
    releaseTabs?.()
    parent.prepend(toolbar)
  })
})

watchPostEffect(() => {
  // 直接切换源码的配色，避免 File Viewer 重新渲染 HTML
  if (htmlPanel.value)
    htmlPanel.value.dataset.viewerTheme = previewDark.value ? 'dark' : 'light'
})

/** 文件加载后接入搜索和格式专属控件 */
function handleLoad() {
  const host = viewer.value?.$el

  if (!(host instanceof HTMLElement))
    return

  const root = host.shadowRoot ?? host

  if (isPdf.value) {
    pdfToolbarStyle?.remove()
    pdfToolbarStyle = document.createElement('style')
    pdfToolbarStyle.textContent = pdfPreviewStyles
    root.append(pdfToolbarStyle)

    const provider = findFileViewerViewStateProvider(root)

    releasePdfViewState?.()
    pdfViewProvider.value = provider ?? undefined
    pdfViewState.value = provider?.getState()
    releasePdfViewState = provider?.subscribe?.((change) => {
      pdfViewState.value = change.state
    })
  }
  else if (isHtml.value) {
    // 重新加载 HTML 可能替换 iframe，先移除旧文档的搜索监听和页签
    detachPreview()

    const frame = root.querySelector('iframe.html-preview-frame')

    if (!(frame instanceof HTMLIFrameElement))
      return

    htmlFrame.value = frame
    htmlPanel.value = frame.parentElement ?? undefined
    htmlToolbar.value = htmlPanel.value?.querySelector<HTMLElement>('.html-viewer-toolbar') ?? undefined
    releaseSearch = bindHtmlPreviewSearch(frame, () => {
      const query = viewer.value?.getSearchState().query

      if (query)
        void viewer.value?.searchDocument(query)
    })
  }
  loadedFile.value = props.file
}

/** 使用同源静态打印框，沿用页面内容安全策略 */
async function printPreview() {
  const instance = viewer.value

  if (!instance || !canPrint.value)
    return

  error.value = ''

  const html = htmlFrame.value?.srcdoc

  const frame = document.createElement('iframe')

  let cleanup: number | undefined

  /** 释放打印框和清理计时器 */
  function removeFrame() {
    window.clearTimeout(cleanup)
    frame.remove()
  }

  frame.className = 'pointer-events-none fixed -left-full top-0 h-screen w-screen border-0'
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals')
  frame.tabIndex = -1
  frame.srcdoc = html ?? '<!doctype html><title></title>'

  try {
    // 1. 等静态文档加载完成，再交给浏览器或对应格式的打印器
    await new Promise<void>((loaded, reject) => {
      const timeout = window.setTimeout(reject, 10_000)

      frame.addEventListener('load', () => {
        window.clearTimeout(timeout)
        loaded()
      }, { once: true })
      document.body.append(frame)
    })

    const target = frame.contentWindow

    if (!target || target.document.compatMode !== 'CSS1Compat')
      throw new Error('Unable to initialize the print frame')

    if (viewer.value !== instance) {
      removeFrame()
      return
    }

    // 2. 浏览器结束打印时移除打印框，未触发事件时定时清理
    cleanup = window.setTimeout(removeFrame, 60_000)
    target.addEventListener('afterprint', removeFrame, { once: true })
    if (html) {
      await waitForFileViewerPrintWindowReady(target)
      target.focus()
      target.print()
    }
    else {
      await instance.printRenderedHtml({ printWindow: target })
    }
  }
  catch {
    removeFrame()
    error.value = viewerText.value('error.print')
  }
}

defineExpose({ canPrint, printPreview })

/**
 * 同步其他格式的预览主题
 * @param theme 渲染器切换后的主题
 */
function syncViewerTheme(theme: 'dark' | 'light') {
  if (!isHtml.value)
    previewDark.value = theme === 'dark'
}

watch(() => props.dark, (value) => {
  previewDark.value = value
})
onBeforeUnmount(detachPreview)

/** 对应格式的渲染器已就绪时，保存待显示的文件 */
const ready = shallowRef<File>()

/**
 * 按扩展名加载预览器，HTML 等格式由文本预览器处理
 * @param extension 文件扩展名
 */
function loadPreviewRenderer(extension?: string) {
  switch (extension) {
    case 'pdf':
      return import('@file-viewer/renderer-pdf')
    case 'xlsx':
      return import('@file-viewer/renderer-spreadsheet')
    case 'docx':
      return import('@file-viewer/renderer-word')
    default:
      return import('@file-viewer/renderer-text')
  }
}

watch(() => props.file, async (file, _, onCleanup) => {
  // 1. 切换文件时清空上一个预览，忽略尚未完成的加载结果
  detachPreview()

  let active = true

  onCleanup(() => {
    active = false
  })
  ready.value = undefined
  error.value = ''
  try {
    // 2. 按文件扩展名加载解析器，加载完成后再显示预览
    setDefaultFileViewerAssetBaseUrl(new URL(import.meta.env.BASE_URL, window.location.href).href)

    const ext = file.name.split('.').pop()?.toLowerCase()

    const module = await loadPreviewRenderer(ext)

    if (active) {
      const unregister = registerFileViewerAutoRendererPreset(module.default, { id: viewerId })

      onCleanup(unregister)
      previewDark.value = props.dark
      ready.value = file
    }
  }
  catch {
    if (active)
      error.value = t('file.previewFailed')
  }
}, { immediate: true })
</script>

<template>
  <NoticeBar v-if="error" as="p" role="alert" tone="destructive" variant="bordered" class="p-base">
    {{ error }}
  </NoticeBar>
  <FileViewer
    v-if="ready"
    :key="file.name"
    ref="viewer"
    :file="file"
    :filename="file.name"
    :options="options"
    class="file-content-preview theme-scope min-w-0"
    :class="[props.schemeClass, { 'dark': previewDark, 'file-content-preview-html': isHtml, 'file-content-preview-document-toolbar': hasDocumentToolbar }, props.fill ? 'min-h-0 flex-1' : 'h-[70vh]']"
    @load-complete="handleLoad"
    @unload-start="detachPreview"
    @operation-availability-change="value => viewerCanPrint = value.print"
    @theme-change="syncViewerTheme"
    @error="value => error = value"
  >
    <template v-if="hasDocumentToolbar" #toolbar-start="{ api, availability, searchState, zoomState }">
      <FilePreviewToolbar
        :api="api"
        :availability="availability"
        :pdf-view="pdfViewState && pdfViewProvider ? { state: pdfViewState, provider: pdfViewProvider } : undefined"
        :search-state="searchState"
        :search-disabled="loadedFile !== props.file"
        :translate="viewerText"
        :zoom="zoomState"
      >
        <template v-if="showHtmlTabs || (isHtml && !props.exportPreview)" #default>
          <div v-if="showHtmlTabs" ref="htmlToolbarSlot" class="panova-html-toolbar-slot" :data-hide-hint="props.exportPreview ? '' : undefined" />
          <span v-else class="text-caption-muted">{{ viewerText('text.html.safePreview') }}</span>
        </template>
      </FilePreviewToolbar>
    </template>
    <template v-if="isHtml && !props.exportPreview" #toolbar-end>
      <Button
        v-if="htmlPanel"
        type="button"
        size="icon-sm"
        variant="ghost"
        class="panova-html-theme-button size-control-tight p-0 hover:bg-accent"
        :title="themeToggleLabel"
        :aria-label="themeToggleLabel"
        @click="previewDark = !previewDark"
      >
        <Sun v-if="previewDark" aria-hidden="true" />
        <Moon v-else aria-hidden="true" />
      </Button>
    </template>
  </FileViewer>
</template>

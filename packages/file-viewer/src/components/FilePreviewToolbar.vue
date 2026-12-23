<script setup lang="ts">
import type { createFileViewerTranslator, FileViewerOperationAvailability, FileViewerPublicApi, FileViewerSearchState, FileViewerViewState, FileViewerViewStateProvider, FileViewerZoomState } from '@file-viewer/core'
import { ChevronLeft, ChevronRight, Minus, PanelLeft, Plus, RotateCcw, RotateCw } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Button } from '@panova/ui/components/ui/button'
import { computed, shallowRef, useTemplateRef, watchPostEffect } from 'vue'
import DocumentPreviewSearch from './DocumentPreviewSearch.vue'

// 单据预览共用搜索、缩放和格式专属控件
defineOptions({ name: 'FilePreviewToolbar' })

const props = defineProps<{
  /** 当前预览器的操作接口 */
  api: FileViewerPublicApi
  /** 当前格式提供的通用操作 */
  availability: FileViewerOperationAvailability
  /** PDF 的页码、旋转和导航窗格 */
  pdfView?: {
    /** 当前 PDF 视图状态 */
    state: FileViewerViewState
    /** 更新 PDF 视图的接口 */
    provider: FileViewerViewStateProvider
  }
  /** 当前文件的搜索结果 */
  searchState: FileViewerSearchState
  /** 文件加载期间禁用搜索 */
  searchDisabled: boolean
  /** 当前缩放比例及可用的缩放方向 */
  zoom: FileViewerZoomState
  /** 预览器的多语言文案 */
  translate: ReturnType<typeof createFileViewerTranslator>
}>()

/** 为渲染器提供格式专属的入口 */
defineSlots<{
  /** 格式专属的入口，如模板 HTML 页面的源码切换 */
  default?: () => unknown
}>()

/** 当前页 */
const page = computed(() => props.pdfView?.state.page ?? 1)

/** 总页数 */
const pageCount = computed(() => props.pdfView?.state.pageCount ?? 1)

/** 当前旋转角度 */
const rotation = computed(() => props.pdfView?.state.rotation ?? 0)

/** 是否展开了 PDF 导航窗格 */
const navigationVisible = computed(() => props.pdfView?.state.navigation?.visible ?? false)

/** 工具栏及左右控件，用于计算搜索框可用宽度 */
const toolbar = useTemplateRef<HTMLElement>('toolbar')

/** 左侧的导航或格式切换 */
const leading = useTemplateRef<HTMLElement>('leading')

/** PDF 分页控件组 */
const pagination = useTemplateRef<HTMLElement>('pagination')

/** 缩放控件组 */
const zoomControls = useTemplateRef<HTMLElement>('zoomControls')

/** PDF 旋转控件组 */
const rotationControls = useTemplateRef<HTMLElement>('rotationControls')

/** 搜索框展开后的宽度 */
const searchWidth = useTemplateRef<HTMLElement>('searchWidth')

/** 工具栏剩余宽度和搜索框所需宽度 */
const searchSpace = shallowRef({ available: 0, required: 0 })

/** 搜索框能与其他控件同行时直接显示 */
const inlineSearch = computed(() => searchSpace.value.required > 0 && searchSpace.value.available >= searchSpace.value.required)

watchPostEffect((onCleanup) => {
  const row = toolbar.value

  const marker = searchWidth.value

  if (!row || !marker)
    return

  const groups = [
    leading.value,
    pagination.value,
    zoomControls.value,
    rotationControls.value,
  ].filter(group => group !== null)

  const observer = new ResizeObserver(() => {
    const gap = Number.parseFloat(getComputedStyle(row).columnGap) || 0

    searchSpace.value = {
      available: groups.reduce((remaining, group) => remaining - group.getBoundingClientRect().width - gap, row.getBoundingClientRect().width),
      required: marker.getBoundingClientRect().width,
    }
  })

  for (const element of [row, marker, ...groups])
    observer.observe(element)

  onCleanup(() => observer.disconnect())
})

/**
 * 依照当前视图应用页码、角度或导航窗格设置
 * @param state 需要更新的视图属性
 */
function applyView(state: FileViewerViewState) {
  void props.pdfView?.provider.applyState?.(state, { source: 'user' })
}

/** PDF 恢复适宽，其他格式恢复原始缩放比例 */
function resetZoom() {
  if (props.pdfView)
    void props.api.fitToView('width')
  else
    void props.api.resetZoom()
}
</script>

<template>
  <div ref="toolbar" part="document-toolbar">
    <span ref="searchWidth" part="document-search-width" aria-hidden="true" />
    <div v-if="$slots.default || props.pdfView" ref="leading" part="document-toolbar-leading">
      <slot />
      <ActionIconButton
        v-if="props.pdfView"
        :label="props.translate('pdf.toolbar.toggleNavigation')"
        :aria-pressed="navigationVisible"
        :part="navigationVisible ? 'document-toolbar-button document-toolbar-selected' : 'document-toolbar-button'"
        @click="applyView({ navigation: { visible: !navigationVisible } })"
      >
        <PanelLeft size="1em" aria-hidden="true" />
      </ActionIconButton>
    </div>
    <div part="document-toolbar-trailing">
      <div v-if="props.pdfView" ref="pagination" part="document-toolbar-group" role="group" :aria-label="props.translate('pdf.nav.pagesTitle')">
        <ActionIconButton :label="props.translate('pdf.toolbar.previousPage')" :disabled="page <= 1" part="document-toolbar-button" @click="applyView({ page: page - 1 })">
          <ChevronLeft size="1em" aria-hidden="true" />
        </ActionIconButton>
        <span part="document-toolbar-value" aria-live="polite">{{ page }} / {{ pageCount }}</span>
        <ActionIconButton :label="props.translate('pdf.toolbar.nextPage')" :disabled="page >= pageCount" part="document-toolbar-button" @click="applyView({ page: page + 1 })">
          <ChevronRight size="1em" aria-hidden="true" />
        </ActionIconButton>
      </div>
      <div v-if="props.pdfView || props.availability.zoom" ref="zoomControls" part="document-toolbar-group document-zoom" role="group" :aria-label="props.translate('toolbar.zoomGroup')">
        <ActionIconButton :label="props.translate('toolbar.zoomOut')" :disabled="!props.zoom.canZoomOut" part="document-toolbar-button document-zoom-button" @click="props.api.zoomOut()">
          <Minus size="1em" aria-hidden="true" />
        </ActionIconButton>
        <Button type="button" size="sm" variant="ghost" part="document-toolbar-button document-zoom-button document-zoom-value" :disabled="!props.pdfView && !props.zoom.canReset" :title="props.translate(props.pdfView ? 'pdf.toolbar.fitWidth' : 'toolbar.zoomReset')" @click="resetZoom">
          {{ props.zoom.label }}
        </Button>
        <ActionIconButton :label="props.translate('toolbar.zoomIn')" :disabled="!props.zoom.canZoomIn" part="document-toolbar-button document-zoom-button" @click="props.api.zoomIn()">
          <Plus size="1em" aria-hidden="true" />
        </ActionIconButton>
      </div>
      <div v-if="props.pdfView" ref="rotationControls" part="document-toolbar-group">
        <ActionIconButton :label="props.translate('pdf.toolbar.rotateLeft')" part="document-toolbar-button" @click="applyView({ rotation: rotation - 90 })">
          <RotateCcw size="1em" aria-hidden="true" />
        </ActionIconButton>
        <span part="document-toolbar-value">{{ rotation }}°</span>
        <ActionIconButton :label="props.translate('pdf.toolbar.rotateRight')" part="document-toolbar-button" @click="applyView({ rotation: rotation + 90 })">
          <RotateCw size="1em" aria-hidden="true" />
        </ActionIconButton>
      </div>
      <DocumentPreviewSearch :api="props.api" :state="props.searchState" :translate="props.translate" :disabled="props.searchDisabled" :inline="inlineSearch" />
    </div>
  </div>
</template>

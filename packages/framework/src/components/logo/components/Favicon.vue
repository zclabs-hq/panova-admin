<script setup lang="ts">
import { useThemeSignature } from '@panova/framework/composables/useTheme'
import { useFavicon } from '@vueuse/core'
import { useTemplateRef, watch } from 'vue'
import Logo from './Logo.vue'

// 浏览器标签页图标，在 App.vue 挂载一次并随主题更新，导出的独立 SVG 需写入实际颜色，不能继承页面 CSS
defineOptions({ name: 'Favicon' })

/** 导出文件的像素尺寸；图形坐标仍由 Logo 的 viewBox 决定 */
const FAVICON_SIZE = 32

/** 背景圆角半径，单位为 SVG 坐标，与 public/favicon.svg 的底块一致 */
const FAVICON_RADIUS = 9

/** 隐藏的 Logo 节点提供当前主题下的 SVG 和计算样式 */
const logoRoot = useTemplateRef<HTMLSpanElement>('logoRoot')

/** 浏览器 favicon 链接由 VueUse 管理 */
const faviconUrl = useFavicon()

/** 深浅色、配色、色弱任一变化后重新读取 Logo 的主题颜色 */
const themeSignature = useThemeSignature()

/** 从当前 Logo 生成独立的带底 SVG，并更新页面的 favicon 链接 */
function updateFavicon() {
  const sourceSvg = logoRoot.value?.querySelector('svg')

  const logoBackground = sourceSvg?.parentElement

  if (!sourceSvg || !logoBackground)
    return

  // 1. 只处理克隆副本，避免导出操作改变页面 Logo 的属性或主题样式
  const faviconSvg = sourceSvg.cloneNode(true)

  if (!(faviconSvg instanceof SVGSVGElement))
    return

  faviconSvg.setAttribute('width', String(FAVICON_SIZE))
  faviconSvg.setAttribute('height', String(FAVICON_SIZE))
  faviconSvg.removeAttribute('class')

  // 2. 克隆与原图的节点顺序一致；将 currentColor 和主题 class 的结果固化为 fill
  const sourceShapes = sourceSvg.querySelectorAll('rect, path')

  faviconSvg.querySelectorAll('rect, path').forEach((shape, index) => {
    const sourceShape = sourceShapes.item(index)

    if (!(sourceShape instanceof Element))
      return
    shape.setAttribute('fill', getComputedStyle(sourceShape).color)
    shape.removeAttribute('class')
  })

  // 3. 带底样式的背景在 Logo 的 HTML 外层，补到 SVG 最底层并覆盖完整画布
  const canvasBounds = sourceSvg.viewBox.baseVal

  const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect')

  background.setAttribute('x', String(canvasBounds.x))
  background.setAttribute('y', String(canvasBounds.y))
  background.setAttribute('width', String(canvasBounds.width))
  background.setAttribute('height', String(canvasBounds.height))
  background.setAttribute('rx', String(FAVICON_RADIUS))
  background.setAttribute('fill', getComputedStyle(logoBackground).backgroundColor)
  faviconSvg.prepend(background)

  // 4. 保留 SVG 命名空间并转义 URL 特殊字符；useFavicon 负责更新已有的 link 标签
  const markup = new XMLSerializer().serializeToString(faviconSvg)

  faviconUrl.value = `data:image/svg+xml,${encodeURIComponent(markup)}`
}

// 等 useTheme 更新根节点样式、Logo 完成挂载后再读取颜色，避免导出上一个主题的图标
watch([logoRoot, themeSignature], updateFavicon, { flush: 'post' })
</script>

<template>
  <!-- 隐藏副本用于计算主题颜色，不占用页面空间，也不参与键盘或读屏导航 -->
  <span ref="logoRoot" aria-hidden="true" class="hidden">
    <Logo variant="badge" />
  </span>
</template>

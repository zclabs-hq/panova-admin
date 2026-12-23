<script setup lang="ts">
import { FileViewerPreview } from '@panova/file-viewer'
import { computed, useTemplateRef } from 'vue'
import { useIsDark } from '#/composables/useTheme'
import { getColorScheme } from '#/constants/theme'
import { useAppStore } from '#/stores/app'

// 按当前工作区的明暗模式和配色预览文件
defineOptions({ name: 'FileContentPreview' })

const props = defineProps<{
  /** 经业务接口授权读取的原件 */
  file: File
  /** 在有明确高度的容器中占满可用空间 */
  fill?: boolean
  /** 单据导出由外层提供打印和下载 */
  exportPreview?: boolean
  /** 单据预览允许查看填充后的 HTML 源码 */
  showHtmlSource?: boolean
}>()

/** 当前工作区的外观偏好 */
const app = useAppStore()

/** 跟随工作区明暗设置 */
const workspaceDark = useIsDark()

/** 预览工具栏沿用工作区的配色方案 */
const scheme = computed(() => `scheme-${getColorScheme(app.settings.colorScheme).preset}`)

/** 外层打印操作使用当前文件的预览器 */
const viewer = useTemplateRef<InstanceType<typeof FileViewerPreview>>('viewer')

/** 当前预览是否可以打印 */
const canPrint = computed(() => viewer.value?.canPrint ?? false)

/** 打印当前文件 */
function printPreview() {
  return viewer.value?.printPreview()
}

defineExpose({ canPrint, printPreview })
</script>

<template>
  <FileViewerPreview
    ref="viewer"
    :file="props.file"
    :fill="props.fill"
    :export-preview="props.exportPreview"
    :show-html-source="props.showHtmlSource"
    :dark="workspaceDark"
    :scheme-class="scheme"
  />
</template>

import { defineAsyncComponent } from 'vue'

/** 打开原件时再加载文件预览器 */
export const FileContentPreview = defineAsyncComponent(() => import('./components/FileContentPreview.vue'))
export { default as BusinessAttachmentDialog } from './components/BusinessAttachmentDialog.vue'
export { canPreviewFile, useFilePreview } from './composables/useFilePreview'
export type { BusinessAttachmentType } from './useBusinessAttachment'
export { useBusinessAttachment } from './useBusinessAttachment'
export { getFileAppearance, getFileExtensionIcon, getFileTypeAppearance } from './utils/file-appearance'
export type { FileAppearanceTarget, FileTypeAppearance } from './utils/file-appearance'

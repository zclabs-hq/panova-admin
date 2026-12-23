<script setup lang="ts">
import type { UseFileTemplatePageReturn } from '../composables/useFileTemplatePage'
import FileTemplateDatasetSheet from './FileTemplateDatasetSheet.vue'
import FileTemplateDocumentSheet from './FileTemplateDocumentSheet.vue'
import FileTemplateImportSheet from './FileTemplateImportSheet.vue'

// 根据模板类型打开导入、单据或数据模板编辑抽屉
defineOptions({ name: 'FileTemplateOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 文件模板页状态 */
  ctx: UseFileTemplatePageReturn
}
</script>

<template>
  <FileTemplateImportSheet :ctx="props.ctx" />
  <FileTemplateDocumentSheet :ctx="props.ctx" />
  <FileTemplateDatasetSheet :ctx="props.ctx" />
</template>

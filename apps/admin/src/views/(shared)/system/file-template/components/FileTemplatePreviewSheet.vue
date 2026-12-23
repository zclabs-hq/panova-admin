<script setup lang="ts">
import type { useFileTemplatePreview } from '../composables/useFileTemplatePreview'
import { Eye } from '@lucide/vue'
import { FormSheet } from '@panova/framework/components/form'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'
import FileTemplatePreviewPanel from './FileTemplatePreviewPanel.vue'

// 窄屏使用抽屉展示模板的示例预览
defineOptions({ name: 'FileTemplatePreviewSheet' })

const props = defineProps<Props>()

/** 转发预览和关闭操作 */
defineEmits<{
  /** 使用当前表单内容生成预览 */
  preview: []
  /** 关闭窄屏预览 */
  close: []
}>()

interface Props {
  /** 预览状态 */
  preview: ReturnType<typeof useFileTemplatePreview>
  /** 上传期间不能生成预览 */
  disabled: boolean
}

const { t } = useI18n()
</script>

<template>
  <FormSheet
    :open="true"
    :title="t('page.system.fileTemplate.preview')"
    width="2xl"
    content-class="col min-h-0 overflow-hidden p-0"
    @update:open="value => !value && $emit('close')"
  >
    <FileTemplatePreviewPanel :preview="props.preview" />
    <template #footer>
      <LoadingButton variant="outline" size="sm" class="mr-auto" :disabled="props.disabled" :loading="props.preview.loading.value" @click="$emit('preview')">
        <template #icon>
          <Eye aria-hidden="true" />
        </template>
        {{ t('page.system.fileTemplate.previewRefresh') }}
      </LoadingButton>
      <Button variant="ghost" size="sm" @click="$emit('close')">
        {{ t('common.close') }}
      </Button>
    </template>
  </FormSheet>
</template>

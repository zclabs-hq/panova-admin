<script setup lang="ts">
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import JobGlueSheet from './components/JobGlueSheet.vue'
import JobOperateSheet from './components/JobOperateSheet.vue'
import JobTable from './components/JobTable.vue'
import JobTriggerSheet from './components/JobTriggerSheet.vue'
import { useJobPage } from './composables/useJobPage'

// 任务管理入口只组合表格与业务弹层
defineOptions({ name: 'PlatformSystemJobJobs' })

const { t } = useI18n()

/** 列表与各操作流程的页面状态 */
const ctx = useJobPage()
</script>

<template>
  <PageMain class="gap-base">
    <JobTable :ctx="ctx" />
    <JobOperateSheet
      :open="ctx.editor.form.open.value"
      :saving="ctx.editor.form.submitting.value"
      :editing="ctx.editor.form.row.value"
      :groups="ctx.groups.value"
      :value="ctx.editor.formValues.value"
      :next-times="ctx.editor.nextTimes.value"
      :preview-loading="ctx.editor.previewLoading.value"
      @preview="ctx.editor.previewNextTime"
      @clear-preview="ctx.editor.clearPreview"
      @update:open="value => { if (!value) ctx.editor.form.handleCloseSheet() }"
      @submit="ctx.editor.form.handleSubmit"
    />
    <JobGlueSheet :open="ctx.glueOpen.value" :job="ctx.selected.value" @update:open="value => { if (!value) ctx.handleCloseGlueSheet() }" />
    <JobTriggerSheet
      :open="ctx.trigger.open.value"
      :job="ctx.trigger.job.value"
      :saving="ctx.trigger.saving.value"
      :addresses="ctx.trigger.addresses.value"
      :address-loading="ctx.trigger.addressLoading.value"
      :address-failed="ctx.trigger.addressFailed.value"
      @retry-addresses="ctx.trigger.loadAddresses"
      @update:open="value => { if (!value) ctx.trigger.handleCloseSheet() }"
      @submit="ctx.trigger.handleSubmit"
    />
    <ConfirmDialog :ctx="ctx.status.dialog" :title="t('page.job.toggle')" :destructive="false" />
    <ConfirmDialog :ctx="ctx.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>

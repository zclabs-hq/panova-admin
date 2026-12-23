<script setup lang="ts">
import { BusinessAttachmentDialog } from '@panova/framework/components/business-file'
import { FileTemplateExportDataDialog, FileTemplateExportDialog, FileTemplateImportDialog } from '@panova/framework/components/file-template'
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { OperationLogSheet } from '@panova/framework/mechanisms/operation-log'
import { APPROVAL_LABELS } from '@panova/framework/plugin'
import { useI18n } from 'vue-i18n'
import salesOrderApproval from './approval'
import SalesOrderOperateSheet from './components/SalesOrderOperateSheet.vue'
import SalesOrderTable from './components/SalesOrderTable.vue'
import { useSalesOrderPage } from './composables/useSalesOrderPage'
import salesOrderOperationLog from './operation-log'
import { SALES_ORDER_ATTACHMENT } from './shared/sales-order-form'

// 销售订单页面组合搜索、列表、编辑，并在具备审批能力时接入提交、撤销和进度抽屉
defineOptions({ name: 'SalesOrder' })

const { t } = useI18n()

/** 订单页面的查询和操作状态 */
const ctx = useSalesOrderPage()

/** 工作流插件提供的审批组件能力 */
const approvalCapability = ctx.approvalCapability

/**
 * 同步提交审批弹窗开关状态
 *
 * @param open 目标开关状态
 */
function setSubmitOpen(open: boolean) {
  if (ctx.approval) {
    ctx.approval.submitOpen.value = open
  }
}
</script>

<template>
  <PageMain>
    <SalesOrderTable :ctx="ctx" />
    <OperationLogSheet :ctx="ctx.operationLog" :definition="salesOrderOperationLog" />
    <BusinessAttachmentDialog :ctx="ctx.attachments" />
    <FileTemplateImportDialog
      v-model:open="ctx.fileTemplate.importOpen.value"
      :business-module="SALES_ORDER_ATTACHMENT.module"
      :business-type="SALES_ORDER_ATTACHMENT.type"
      :disabled-reason="ctx.fieldPermissionsReady.value && !ctx.canImportOrder.value ? t('page.sales.order.importDisabledHint') : undefined"
    />
    <FileTemplateExportDialog
      v-model:open="ctx.fileTemplate.exportOpen.value"
      :business-module="SALES_ORDER_ATTACHMENT.module"
      :business-type="SALES_ORDER_ATTACHMENT.type"
      :records="ctx.fileTemplate.records.value"
      :initial-locale="ctx.fileTemplate.exportInitialLocale.value"
      :preview="ctx.fileTemplate.previewRecord"
      :submit="ctx.fileTemplate.submitExport"
    />
    <FileTemplateExportDataDialog
      v-model:open="ctx.fileTemplate.datasetExportOpen.value"
      :business-module="SALES_ORDER_ATTACHMENT.module"
      :business-type="SALES_ORDER_ATTACHMENT.type"
      :business-name="t('common.entity.salesOrder')"
      :filter-conditions="ctx.fileTemplate.filterConditions.value"
      :submit="ctx.fileTemplate.submitDatasetExport"
    />
    <SalesOrderOperateSheet
      :form="ctx.page.form"
      :field-permissions="ctx.fieldPermissions.value"
      :field-permissions-ready="ctx.fieldPermissionsReady.value"
      :can-create-order="ctx.canCreateOrder.value"
      :custom-field-defs="ctx.customFieldDefs.value"
    />
    <ConfirmDialog :ctx="ctx.page.remove.dialog" :title="t('common.delete')" />
    <template v-if="ctx.approval && approvalCapability">
      <component
        :is="approvalCapability.SubmitDialog"
        :open="ctx.approval.submitOpen.value"
        :definition="salesOrderApproval"
        :document="ctx.approval.submitDocument.value"
        :preview="ctx.approval.submitPreview.value"
        :preview-loading="ctx.approval.submitPreviewLoading.value"
        :loading="ctx.approval.submitting.value"
        @update:open="setSubmitOpen"
        @submit="ctx.approval.submit"
      />
      <ConfirmDialog :ctx="ctx.approval.revoke.dialog" :title="t(APPROVAL_LABELS.revoke)" :destructive="false" />
      <component
        :is="approvalCapability.Sheet"
        :ctx="ctx.approval.sheet"
        :subject="salesOrderApproval.subject"
        @changed="ctx.approval.refreshRows"
      />
    </template>
  </PageMain>
</template>

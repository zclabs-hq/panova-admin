<script setup lang="ts">
import type { UseSalesOrderPageReturn } from '../composables/useSalesOrderPage'
import { Download, Plus, Trash, Upload } from '@lucide/vue'
import {
  DataTableBulkActionPopover,
  DataTableBulkActions,
  DataTablePagination,
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { FileTemplateQuickExport } from '@panova/framework/components/file-template'
import { isFieldHidden } from '@panova/framework/mechanisms/field-permission'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Button } from '@panova/ui/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { SALES_ORDER_ATTACHMENT } from '../shared/sales-order-form'
import SalesOrderSearch from './SalesOrderSearch.vue'

interface Props {
  /** 订单表格、行操作与编辑详情入口 */
  ctx: UseSalesOrderPageReturn
}

// 销售订单的列表、加载与行操作
defineOptions({ name: 'SalesOrderTable' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 当前销售订单的数据表格 */
const table = computed(() => props.ctx.page.table)

/** 分页请求中的加载状态 */
const loading = computed(() => table.value.loading.value)

/** 导入图标的悬停提示文案，字段权限不足时提示具体原因 */
const importTooltip = computed(() =>
  props.ctx.fieldPermissionsReady.value && !props.ctx.canImportOrder.value
    ? t('page.sales.order.importDisabledHint')
    : t('import.action'),
)

/** 打开新增表单 */
function handleOpenCreateSheet() {
  if (!props.ctx.canCreateOrder.value) {
    return
  }
  props.ctx.page.form.handleOpenCreateSheet()
}

/** 打开导入对话框 */
function handleOpenImportDialog() {
  if (!props.ctx.canImportOrder.value) {
    return
  }
  props.ctx.fileTemplate.handleOpenImportDialog()
}
</script>

<template>
  <DataTableRoot
    class="h-full flex-1"
  >
    <template #filter>
      <SalesOrderSearch
        :table="table"
        :bill-type-dict="props.ctx.billTypeDict"
        :hide-bill-type="isFieldHidden(props.ctx.fieldPermissions.value, 'billType')"
      />
    </template>

    <template #toolbar>
      <DataTableToolbar
        :table="table.table"
        :loading="loading"
        @refresh="props.ctx.refresh"
      >
        <template #actions>
          <Button
            v-if="authStore.hasPerm('sls:order:create')"
            variant="default"
            size="sm"
            :disabled="!props.ctx.canCreateOrder.value"
            :title="props.ctx.fieldPermissionsReady.value && !props.ctx.canCreateOrder.value ? t('page.sales.order.createDisabledHint') : undefined"
            @click="handleOpenCreateSheet"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('common.create') }}
          </Button>
        </template>

        <template #tools>
          <Tooltip v-if="authStore.hasPerm('sls:order:import')">
            <TooltipTrigger as-child>
              <ActionIconButton
                :label="importTooltip"
                :tight="false"
                :tooltip="false"
                variant="outline"
                :aria-disabled="!props.ctx.canImportOrder.value ? true : undefined"
                :class="!props.ctx.canImportOrder.value && 'cursor-not-allowed opacity-50'"
                @click="handleOpenImportDialog"
              >
                <Upload aria-hidden="true" />
              </ActionIconButton>
            </TooltipTrigger>
            <TooltipContent>{{ importTooltip }}</TooltipContent>
          </Tooltip>

          <FileTemplateQuickExport
            v-if="authStore.hasPerm('sls:order:export')"
            :business-module="SALES_ORDER_ATTACHMENT.module"
            :business-type="SALES_ORDER_ATTACHMENT.type"
            :records="props.ctx.fileTemplate.records.value"
            :submit="props.ctx.fileTemplate.submitExport"
            @more="props.ctx.fileTemplate.handleOpenExportDialog"
          />
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="table.table"
      :loading="loading"
      @refresh="props.ctx.refresh"
    >
      <template #cell-actions="{ row }">
        <DataTableRowActions
          :row="row"
          :actions="props.ctx.rowActions.value"
          class="justify-center"
        >
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="props.ctx.page.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
      </template>
    </DataTableTable>

    <DataTableBulkActions :table="table.table">
      <DataTableBulkActionPopover
        v-if="authStore.hasPerm('sls:order:delete')"
        :ctx="props.ctx.page.remove.selectedPopover"
        :label="t('common.delete')"
        :icon="Trash"
        destructive
      />
    </DataTableBulkActions>

    <template #pagination>
      <DataTablePagination :table="table.table" :loading="loading">
        <template #trailing>
          <Tooltip v-if="authStore.hasPerm('sls:order:export-data')">
            <TooltipTrigger as-child>
              <ActionIconButton
                :label="t('page.sales.order.datasetAction')"
                :tight="false"
                :tooltip="false"
                @click="props.ctx.fileTemplate.handleOpenDatasetExportDialog()"
              >
                <Download aria-hidden="true" />
              </ActionIconButton>
            </TooltipTrigger>
            <TooltipContent>{{ t('page.sales.order.datasetAction') }}</TooltipContent>
          </Tooltip>
        </template>
      </DataTablePagination>
    </template>
  </DataTableRoot>
</template>

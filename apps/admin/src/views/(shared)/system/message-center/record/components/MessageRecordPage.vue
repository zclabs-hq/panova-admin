<script setup lang="ts">
import type { UseMessageRecordPageReturn } from '../composables/useMessageRecordPage'
import { Send } from '@lucide/vue'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
  DataTableToolbarSelect,
} from '@panova/framework/components/data-table'
import { ConfirmDialog } from '@panova/framework/components/form'
import { MessageStatusBadge } from '@panova/framework/components/message'
import { PageMain } from '@panova/framework/components/page'
import { MESSAGE_SOURCE_TYPE, MESSAGE_STATUS } from '@panova/framework/enums'
import { toEnumSearchValue } from '@panova/framework/lib/form'
import { useAuthStore } from '@panova/framework/stores/auth'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { isEnumValue } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MessageDeliverySheet from './MessageDeliverySheet.vue'
import MessageManualSendSheet from './MessageManualSendSheet.vue'
import MessageRescheduleDialog from './MessageRescheduleDialog.vue'

// 发送记录页：消息列表、投递明细、修改或取消预约和手动发送
defineOptions({ name: 'MessageRecordPage' })

const props = defineProps<Props>()

interface Props {
  /** 发送记录页状态 */
  ctx: UseMessageRecordPageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 当前分页表格 */
const table = computed(() => props.ctx.table)

/** 数据请求中的加载状态 */
const loading = computed(() => table.value.loading.value)

/** 关键词搜索框绑定的查询草稿 */
const keyword = props.ctx.table.bindSearchField('title')
</script>

<template>
  <PageMain>
    <DataTableRoot class="h-full flex-1">
      <template #toolbar>
        <DataTableToolbar
          v-model:search="keyword"
          :table="table.table"
          :loading="loading"
          :search-placeholder="t('fields.inputPlaceholder', { label: t('page.system.messageRecord.column.subject') })"
          @search="table.search"
          @refresh="table.refresh"
        >
          <template #actions>
            <OptionSelect
              v-if="props.ctx.canQueryTenants.value"
              :model-value="props.ctx.tenantSelection.value"
              :options="props.ctx.tenantOptions.value"
              :loading="props.ctx.tenantsLoading.value"
              :aria-label="t('messageQuota.tenant')"
              search-mode="remote"
              class="w-48"
              @search="props.ctx.setTenantKeyword"
              @update:model-value="props.ctx.selectTenant"
            />
            <Button v-if="authStore.hasPerm('sys:message-record:send')" size="sm" @click="props.ctx.manual.handleOpenSheet()">
              <Send class="size-4" aria-hidden="true" />
              {{ t('page.system.messageRecord.manual.open') }}
            </Button>
            <DataTableToolbarSelect
              :label="t('page.system.messageRecord.column.source')"
              :model-value="table.searchParams.value.sourceType"
              :options="props.ctx.sourceOptions.value"
              :parse="(value) => toEnumSearchValue(value, item => isEnumValue(MESSAGE_SOURCE_TYPE, item))"
              @update:model-value="(sourceType) => table.updateSearchParams({ sourceType })"
            />
            <DataTableToolbarSelect
              :label="t('common.status')"
              :model-value="table.searchParams.value.status"
              :options="props.ctx.statusOptions.value"
              :parse="(value) => toEnumSearchValue(value, item => isEnumValue(MESSAGE_STATUS, item))"
              @update:model-value="(status) => table.updateSearchParams({ status })"
            />
          </template>
        </DataTableToolbar>
      </template>

      <DataTableTable :table="table.table" :loading="loading" @refresh="table.refresh">
        <template #cell-subject="{ value }">
          <span class="line-clamp-2 font-medium whitespace-normal" :title="String(value)">{{ value }}</span>
        </template>

        <template #cell-status="{ row }">
          <MessageStatusBadge
            :label="props.ctx.statusDict.label(row.status)"
            :badge-class="props.ctx.statusDict.colorClass(row.status)"
            :title="row.lastError ?? undefined"
          />
        </template>

        <!-- 投递统计：接收人数、成功数、失败数 -->
        <template #cell-result="{ row }">
          <span v-if="row.receiverCount > 0" class="text-sm">
            {{ t('page.system.messageRecord.resultSummary', { receivers: row.receiverCount, success: row.successCount, failed: row.failedCount }) }}
          </span>
          <span v-else class="text-description-muted">-</span>
        </template>

        <template #cell-actions="{ row }">
          <DataTableRowActions :row="row" :actions="props.ctx.rowActions.value" class="justify-center" />
        </template>

        <template #context-menu="{ row }">
          <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
        </template>
      </DataTableTable>

      <template #pagination>
        <DataTablePagination :table="table.table" :loading="loading" />
      </template>
    </DataTableRoot>

    <MessageDeliverySheet :deliveries="props.ctx.deliveries" />
    <MessageManualSendSheet :manual="props.ctx.manual" />
    <MessageRescheduleDialog :reschedule="props.ctx.reschedule" />
    <ConfirmDialog :ctx="props.ctx.cancel.dialog" :title="t('page.system.messageRecord.cancel')" />
  </PageMain>
</template>

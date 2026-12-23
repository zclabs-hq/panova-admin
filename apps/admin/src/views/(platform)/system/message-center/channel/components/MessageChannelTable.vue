<script setup lang="ts">
import type { UseMessageChannelPageReturn } from '../composables/useMessageChannelPage'
import { Plus } from '@lucide/vue'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MessageChannelSearch from './MessageChannelSearch.vue'

// 渠道账号表格：展示列在 table/columns.ts 渲染，这里只保留交互插槽
defineOptions({ name: 'MessageChannelTable' })

const props = defineProps<Props>()

interface Props {
  /** 渠道账号页面状态 */
  ctx: UseMessageChannelPageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 渠道账号数据表格 */
const table = computed(() => props.ctx.page.table)

/** 分页请求中的加载状态 */
const loading = computed(() => table.value.loading.value)

/** 打开新增表单 */
function handleOpenCreateSheet() {
  props.ctx.page.form.handleOpenCreateSheet()
}
</script>

<template>
  <DataTableRoot class="h-full flex-1">
    <template #filter>
      <MessageChannelSearch :ctx="props.ctx" />
    </template>

    <template #toolbar>
      <DataTableToolbar :table="table.table" :loading="loading" @refresh="table.refresh">
        <template #actions>
          <Button
            v-if="authStore.hasPerm('sys:message-channel:create')"
            variant="default"
            size="sm"
            :disabled="props.ctx.drivers.value.length === 0"
            @click="handleOpenCreateSheet"
          >
            <Plus class="size-4" />
            {{ t('common.create') }}
          </Button>
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable :table="table.table" :loading="loading" fill-column="name" @refresh="table.refresh">
      <template #cell-actions="{ row }">
        <DataTableRowActions :row="row" :actions="props.ctx.rowActions" class="justify-center">
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="props.ctx.page.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions" />
      </template>
    </DataTableTable>

    <template #pagination>
      <DataTablePagination :table="table.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>

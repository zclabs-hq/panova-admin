<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UseTenantPageReturn } from '../composables/useTenantPage'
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
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, TENANT_STATUS } from '@panova/framework/enums'
import { formatDate } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ResponsiveTabs } from '@panova/ui/components/ui-ext/responsive-tabs'
import { Button } from '@panova/ui/components/ui/button'
import { isEnumValue } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getTenantExpiryHint } from '../shared'
import { createTenantRowActions } from '../table/tenant-actions'

// 租户列表：全宽表格，按状态分段筛选，可从操作列进入详情
defineOptions({ name: 'TenantTable' })

const props = defineProps<Props>()

interface Props {
  /** 租户列表、编辑、启停、删除与详情入口 */
  ctx: UseTenantPageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 租户状态字典 */
const statusDict = useDict(DICT_TYPE.TENANT_STATUS)

/** 租户列表状态 */
const list = computed(() => props.ctx.list)

/** 租户分页表格 */
const tenantTable = computed(() => list.value.table)

/** 租户分页请求中的加载状态 */
const loading = computed(() => list.value.loading.value)

/** 不按状态过滤的分段值，提交给接口时换成空字符串 */
const ALL_STATUS_TAB = 'all'

/** 状态分段：全部在前，其余按租户状态字典的顺序；页签和移动端下拉共用，取值用字符串与接口筛选值对齐 */
const statusOptions = computed<SelectOption<string>[]>(() => [
  {
    value: ALL_STATUS_TAB,
    label: t('common.all'),
  },
  ...statusDict.options.value.map(option => ({
    label: option.label,
    value: String(option.value),
  })),
])

/** 当前选中的状态分段 */
const statusTab = computed(() => list.value.status.value === ''
  ? ALL_STATUS_TAB
  : list.value.status.value)

/** 搜索输入框与租户关键词双向同步 */
const keyword = computed({
  get: () => list.value.keyword.value,
  set: (value: string | number) => {
    list.value.keyword.value = String(value)
  },
})

/** 当前页每个租户的到期提示，模板中按租户 ID 读取 */
const expiryHints = computed(() => new Map(
  list.value.tenants.value.map(row => [
    row.id,
    getTenantExpiryHint(row.expiredDate),
  ]),
))

/** 查看、代入登录、启停、归档与删除行操作 */
const rowActions = computed(() =>
  createTenantRowActions(t, {
    onView: row => props.ctx.selectTenant(row),
    onImpersonate: row => props.ctx.openImpersonateOwnerOf(row),
    onStatusChange: row => props.ctx.status.handleOpenDialog(row),
    onArchive: row => props.ctx.status.handleOpenArchiveDialog(row),
    onDelete: row => props.ctx.remove.handleOpenDialog(row),
  }),
)

/**
 * 切换状态分段并回到第一页
 * @param value 分段的值
 */
function handleStatusChange(value: Nullable<string | number>) {
  if (value === ALL_STATUS_TAB) {
    void list.value.setStatus('')
    return
  }

  const status = typeof value === 'string' && value !== ''
    ? Number(value)
    : null

  if (isEnumValue(TENANT_STATUS, status))
    void list.value.setStatus(`${status}`)
}

/** 提交名称或编码关键词并回到第一页 */
function handleSearch() {
  void list.value.search()
}
</script>

<template>
  <DataTableRoot class="h-full flex-1">
    <template #toolbar>
      <DataTableToolbar
        v-model:search="keyword"
        :table="tenantTable.table"
        :loading="loading"
        :search-placeholder="t('page.system.tenant.searchPlaceholder')"
        @search="handleSearch"
        @refresh="tenantTable.refresh"
      >
        <template #actions>
          <Button
            v-if="authStore.hasPerm('sys:tenant:create')"
            size="sm"
            @click="ctx.form.handleOpenCreateSheet()"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('page.system.tenant.createTenant') }}
          </Button>
          <ResponsiveTabs
            :model-value="statusTab"
            :options="statusOptions"
            :label="t('common.status')"
            dropdown-class="w-24"
            @update:model-value="handleStatusChange"
          />
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="tenantTable.table"
      :loading="loading"
      @refresh="tenantTable.refresh"
    >
      <template #cell-expiredDate="{ row }">
        <div class="col min-w-0 gap-0.5">
          <span class="leading-tight">
            {{ row.expiredDate ? formatDate(row.expiredDate) : t('page.system.tenant.longTerm') }}
          </span>
          <span
            v-if="expiryHints.get(row.id)"
            class="text-xs leading-tight"
            :class="expiryHints.get(row.id)?.expired ? 'text-destructive' : 'text-warning'"
          >
            {{ t(expiryHints.get(row.id)?.labelKey ?? '', { days: expiryHints.get(row.id)?.days }) }}
          </span>
        </div>
      </template>

      <template #cell-actions="{ row }">
        <DataTableRowActions :row="row" :actions="rowActions" class="justify-center">
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="props.ctx.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="rowActions" />
      </template>
    </DataTableTable>

    <template #pagination>
      <DataTablePagination :table="tenantTable.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>

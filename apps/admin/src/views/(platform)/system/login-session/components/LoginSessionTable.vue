<script setup lang="ts">
import type { UseLoginSessionPageReturn } from '../composables/useLoginSessionPage'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
  DataTableToolbarSelect,
} from '@panova/framework/components/data-table'
import { LOGIN_DEVICE } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { toEnumSearchValue } from '@panova/framework/lib/form'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { toDisplayText } from '@panova/utils/display'
import { isEnumValue } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formatLoginSessionClient,
  formatLoginSessionContextTenant,
  formatLoginSessionOwnerName,
  toLoginSessionStatusSearchValue,
} from '../shared'

// 登录会话数据表格：列只展示单行主信息，完整明细放到可展开的详情行里
defineOptions({ name: 'LoginSessionTable' })

const props = defineProps<Props>()

interface Props {
  /** 登录会话表格、选择状态和撤销操作 */
  ctx: UseLoginSessionPageReturn
}

const { t } = useI18n()

/** 当前登录会话的数据表格 */
const table = computed(() => props.ctx.table)

/** 数据请求中的加载状态 */
const loading = computed(() => table.value.loading.value)

/** 关键词搜索框绑定的查询草稿 */
const keyword = props.ctx.table.bindSearchField('keyword')
</script>

<template>
  <DataTableRoot
    class="h-full flex-1"
  >
    <template #toolbar>
      <DataTableToolbar
        v-model:search="keyword"
        :table="table.table"
        :loading="loading"
        :search-placeholder="t('fields.inputPlaceholder', { label: t('page.system.loginSession.keyword') })"
        @search="table.search"
        @refresh="table.refresh"
      >
        <template #actions>
          <DataTableToolbarSelect
            :label="t('page.system.loginSession.device.title')"
            :model-value="table.searchParams.value.loginDevice"
            :options="props.ctx.deviceOptions.value"
            :parse="(value) => toEnumSearchValue(value, (device) => isEnumValue(LOGIN_DEVICE, device))"
            @update:model-value="(loginDevice) => table.updateSearchParams({ loginDevice })"
          />
          <DataTableToolbarSelect
            class="w-44"
            :label="t('common.status')"
            :model-value="table.searchParams.value.status"
            :options="props.ctx.statusOptions.value"
            :parse="toLoginSessionStatusSearchValue"
            @update:model-value="(status) => table.updateSearchParams({ status })"
          />
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="table.table"
      :loading="loading"
      @refresh="table.refresh"
    >
      <!-- 用户列显示归属人姓名，详情插槽负责展开内容 -->
      <template #cell-user="{ row }">
        <div class="truncate font-medium">
          {{ formatLoginSessionOwnerName(row) }}
        </div>
      </template>

      <!-- 状态：单个状态徽标，撤销原因收进详情 -->
      <template #cell-status="{ row }">
        <span :class="[BADGE_BASE_CLASS, props.ctx.statusDict.colorClass(row.status)]">
          {{ props.ctx.statusDict.label(row.status) }}
        </span>
      </template>

      <!-- 设备：单个设备徽标，UA 收进详情 -->
      <template #cell-loginDevice="{ row }">
        <span :class="[BADGE_BASE_CLASS, props.ctx.deviceDict.colorClass(row.loginDevice)]">
          {{ props.ctx.deviceDict.label(row.loginDevice) }}
        </span>
      </template>

      <!-- 每行操作，比如撤销指定设备的登录会话 -->
      <template #cell-actions="{ row }">
        <DataTableRowActions
          :row="row"
          :actions="props.ctx.rowActions.value"
          class="justify-center"
        />
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
      </template>

      <!-- 用户列详情，按身份、上下文、设备和生命周期分组 -->
      <template #expanded-user="{ row }">
        <div class="grid gap-base rounded-lg border bg-background p-base md:grid-cols-2 xl:grid-cols-4">
          <section class="col gap-base">
            <p class="text-label-muted">
              {{ t('page.system.loginSession.detail.identity') }}
            </p>
            <div class="col min-w-0 gap-tight">
              <p class="truncate font-medium">
                {{ formatLoginSessionOwnerName(row) }}
              </p>
              <dl class="col gap-tight text-sm">
                <div>
                  <dt class="text-caption-muted">
                    {{ t('page.system.loginSession.detail.account') }}
                  </dt>
                  <dd class="wrap-break-word">
                    {{ toDisplayText(row.account) }}
                  </dd>
                </div>
                <div v-if="row.tenantUserId">
                  <dt class="text-caption-muted">
                    {{ t('page.system.loginSession.tenantUserId') }}
                  </dt>
                  <dd class="wrap-break-word">
                    {{ toDisplayText(row.tenantUserId) }}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <section class="col gap-base">
            <p class="text-label-muted">
              {{ t('page.system.loginSession.context.title') }}
            </p>
            <div class="col min-w-0 gap-tight">
              <p class="font-medium">
                {{ props.ctx.contextTypeDict.label(row.contextType) }}
              </p>
              <dl v-if="formatLoginSessionContextTenant(row)" class="col gap-tight text-sm">
                <div>
                  <dt class="text-caption-muted">
                    {{ t('page.system.loginSession.detail.tenantId') }}
                  </dt>
                  <dd class="wrap-break-word">
                    {{ formatLoginSessionContextTenant(row) }}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <section class="col gap-base">
            <p class="text-label-muted">
              {{ t('page.system.loginSession.detail.origin') }}
            </p>
            <dl class="col gap-tight text-sm">
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.system.loginSession.device.title') }}
                </dt>
                <dd>{{ props.ctx.deviceDict.label(row.loginDevice) }}</dd>
              </div>
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.system.loginSession.client') }}
                </dt>
                <dd class="wrap-break-word">
                  {{ formatLoginSessionClient(row) }}
                </dd>
              </div>
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.system.loginSession.detail.userAgent') }}
                </dt>
                <dd class="text-description-muted break-all">
                  {{ toDisplayText(row.userAgent) }}
                </dd>
              </div>
            </dl>
          </section>

          <section class="col gap-base">
            <p class="text-label-muted">
              {{ t('page.system.loginSession.detail.lifecycle') }}
            </p>
            <dl class="col gap-tight text-sm">
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.system.loginSession.loginTime') }}
                </dt>
                <dd>{{ formatDisplayDateTime(row.createdAt) }}</dd>
              </div>
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.system.loginSession.lastAuthAt') }}
                </dt>
                <dd>{{ formatDisplayDateTime(row.lastActiveAt) }}</dd>
              </div>
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.system.loginSession.expiredAt') }}
                </dt>
                <dd>{{ formatDisplayDateTime(row.expiredAt) }}</dd>
              </div>
            </dl>
          </section>
        </div>
      </template>
    </DataTableTable>

    <template #pagination>
      <DataTablePagination :table="table.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>

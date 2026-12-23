<script setup lang="ts">
import type { UseAnnouncementStatsReturn } from '../composables/useAnnouncementStats'
import { BellRing, Download, RotateCcw } from '@lucide/vue'
import { DataTablePagination, DataTableRoot, DataTableTable, DataTableToolbar } from '@panova/framework/components/data-table'
import { FormDialog } from '@panova/framework/components/form'
import { ANNOUNCEMENT_STATUS } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { InputGroupLabel, InputGroupSelect } from '@panova/ui/components/ui-ext/input-group'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MessageChannelCheckboxes } from '../../scene'

// 阅读情况：紧凑汇总、人员搜索和服务端分页；导出与提醒始终针对全体人员
defineOptions({ name: 'AnnouncementStatsDialog' })

const props = defineProps<{
  /** 统计、分页和操作 */
  stats: UseAnnouncementStatsReturn
}>()

const { t } = useI18n()

/** 当前身份的按钮权限 */
const authStore = useAuthStore()

/** 查看的公告 */
const announcement = computed(() => props.stats.announcement.value)

/** 汇总数据 */
const data = computed(() => props.stats.stats.value)

/** 是否显示回执相关内容 */
const needsReceipt = computed(() => props.stats.needsReceipt.value)

/** 已发布公告中，有权限的管理员可以提醒 */
const canRemind = computed(() => announcement.value?.status === ANNOUNCEMENT_STATUS.PUBLISHED && authStore.hasPerm('sys:announcement:remind'))

/** 汇总以一行展示，原始接收人数仅在锁定公告中显示，历史为零时不占位置 */
const summary = computed(() => {
  const value = data.value

  return [
    {
      key: 'audience',
      label: t('page.system.announcement.stats.audience'),
      value: value?.audienceCount ?? EMPTY_VALUE_PLACEHOLDER,
    },
    {
      key: 'read',
      label: t('page.system.announcement.stats.read'),
      value: value?.readCount ?? EMPTY_VALUE_PLACEHOLDER,
    },
    {
      key: 'unread',
      label: t('page.system.announcement.stats.unread'),
      value: value
        ? Math.max(0, value.audienceCount - value.readCount)
        : EMPTY_VALUE_PLACEHOLDER,
    },
    ...(needsReceipt.value
      ? [
          {
            key: 'receipt',
            label: t('page.system.announcement.stats.receipt'),
            value: value?.receiptCount ?? EMPTY_VALUE_PLACEHOLDER,
          },
          {
            key: 'overdue',
            label: t('page.system.announcement.stats.overdue'),
            value: value?.overdueCount ?? EMPTY_VALUE_PLACEHOLDER,
          },
        ]
      : []),
    ...(announcement.value?.lockReceiverFlag
      ? [
          {
            key: 'locked',
            label: t('page.system.announcement.stats.locked'),
            value: value?.lockedCount ?? EMPTY_VALUE_PLACEHOLDER,
          },
        ]
      : []),
    ...(value && value.historyCount > 0
      ? [
          {
            key: 'history',
            label: t('page.system.announcement.stats.history'),
            value: value.historyCount,
          },
        ]
      : []),
  ]
})

/** 区分正在执行的底部按钮，避免导出与提醒同时显示加载状态 */
const pendingFooterAction = ref<'export' | 'remind' | null>(null)

/** 导出全部人员阅读统计 */
async function handleExport() {
  pendingFooterAction.value = 'export'
  try {
    await props.stats.handleExport()
  }
  finally {
    pendingFooterAction.value = null
  }
}

/** 发送未读或未回执提醒 */
async function handleRemind() {
  pendingFooterAction.value = 'remind'
  try {
    await props.stats.handleRemind()
  }
  finally {
    pendingFooterAction.value = null
  }
}
</script>

<template>
  <FormDialog
    :open="props.stats.open.value"
    :title="t('page.system.announcement.stats.title')"
    :description="announcement?.title ?? ''"
    width="xl"
    content-class="col h-[min(55vh,32rem)] flex-initial overflow-hidden p-base"
    @update:open="open => !open && props.stats.handleCloseDialog()"
  >
    <!-- 统计条、搜索栏、表格同属一张阅读名单，统一用 gap-tight -->
    <div class="col min-h-0 flex-1 gap-tight">
      <div class="row shrink-0 flex-wrap gap-base rounded-md bg-muted/70 px-base py-tight">
        <dl class="row flex-wrap gap-x-base gap-y-tight">
          <div v-for="item in summary" :key="item.key" class="row-inline gap-tight">
            <dt class="text-caption-muted">
              {{ item.label }}
            </dt>
            <dd class="text-sm font-semibold">
              {{ item.value }}
            </dd>
          </div>
        </dl>
        <span v-if="data?.lastRemindAt" class="ml-auto text-caption-muted">
          {{ t('page.system.announcement.stats.lastRemind', { time: formatDisplayDateTime(data.lastRemindAt) }) }}
        </span>
      </div>

      <DataTableRoot class="flex-1" surface="card">
        <template #toolbar>
          <DataTableToolbar
            :table="props.stats.table.table"
            :search="props.stats.keyword.value"
            :search-placeholder="t('page.system.announcement.stats.searchPlaceholder')"
            :search-maxlength="100"
            :loading="props.stats.loading.value"
            :show-column-toggle="false"
            @update:search="props.stats.setKeyword"
            @search="props.stats.handleSearch"
          >
            <template #actions>
              <InputGroup class="w-56">
                <InputGroupLabel>{{ t('page.system.announcement.stats.readState') }}</InputGroupLabel>
                <InputGroupSelect
                  :model-value="props.stats.state.value"
                  :options="props.stats.stateOptions.value"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.announcement.stats.readState') })"
                  :aria-label="t('page.system.announcement.stats.readState')"
                  @update:model-value="props.stats.setState"
                />
              </InputGroup>
              <InputGroup class="w-56">
                <InputGroupLabel>{{ t('page.system.announcement.stats.scope') }}</InputGroupLabel>
                <InputGroupSelect
                  :model-value="props.stats.scope.value"
                  :options="props.stats.scopeOptions.value"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.announcement.stats.scope') })"
                  :aria-label="t('page.system.announcement.stats.scope')"
                  @update:model-value="props.stats.setScope"
                />
              </InputGroup>
            </template>
            <template #tools>
              <Button type="button" variant="outline" size="sm" :disabled="props.stats.loading.value" @click="props.stats.handleReset">
                <RotateCcw class="size-4" aria-hidden="true" />
                {{ t('common.reset') }}
              </Button>
            </template>
          </DataTableToolbar>

          <p v-if="props.stats.error.value" role="alert" class="text-sm text-destructive">
            {{ t('page.system.announcement.stats.loadFailed') }}
          </p>
        </template>
        <DataTableTable
          :table="props.stats.table.table"
          :loading="props.stats.loading.value"
          :empty-text="t('page.system.announcement.stats.empty')"
          :show-footer="false"
          :enable-row-context-menu="false"
        >
          <template #cell-userName="{ row }">
            <div class="row min-w-0 gap-tight">
              <span class="truncate font-medium" :title="row.userName">{{ row.userName }}</span>
              <span v-if="row.account" class="truncate text-caption-muted" :title="row.account">{{ row.account }}</span>
            </div>
          </template>
          <template #cell-readState="{ row }">
            <span :class="[BADGE_BASE_CLASS, row.readAt ? TONE_CLASS.success : TONE_CLASS.muted]">
              {{ row.readAt ? t('page.system.announcement.stats.read') : t('page.system.announcement.stats.unread') }}
            </span>
          </template>
          <template #cell-receiptState="{ row }">
            <span class="row-inline flex-wrap gap-tight">
              <span :class="[BADGE_BASE_CLASS, row.receiptAt ? TONE_CLASS.success : TONE_CLASS.muted]">
                {{ row.receiptAt ? t('page.system.announcement.stats.receipt') : t('page.system.announcement.stats.noReceipt') }}
              </span>
              <span v-if="row.overdue" class="text-xs text-destructive">{{ t('page.system.announcement.stats.overdueTag') }}</span>
            </span>
          </template>
          <template #cell-current="{ row }">
            <span class="text-caption-muted">
              {{ row.current ? t('page.system.announcement.stats.current') : t('page.system.announcement.stats.historyTag') }}
            </span>
          </template>
        </DataTableTable>
        <template #pagination>
          <DataTablePagination :table="props.stats.table.table" :loading="props.stats.loading.value" />
        </template>
      </DataTableRoot>
    </div>

    <template #footer>
      <div v-if="canRemind" class="mr-auto row flex-wrap gap-x-base gap-y-tight">
        <span class="text-caption-muted">{{ t('page.system.announcement.stats.remindChannels') }}</span>
        <MessageChannelCheckboxes
          :model-value="props.stats.remindChannels.value"
          :available="props.stats.availableRemindChannels.value"
          :disabled="props.stats.busy.value || props.stats.loading.value"
          @update:model-value="props.stats.setRemindChannels"
        />
      </div>
      <LoadingButton
        v-if="authStore.hasPerm('sys:announcement:export')"
        type="button"
        variant="outline"
        size="sm"
        :loading="props.stats.busy.value && pendingFooterAction === 'export'"
        :disabled="!data || props.stats.busy.value || props.stats.loading.value"
        @click="handleExport"
      >
        <template #icon>
          <Download aria-hidden="true" />
        </template>
        {{ t('page.system.announcement.stats.exportAll') }}
      </LoadingButton>
      <LoadingButton
        v-if="canRemind"
        type="button"
        size="sm"
        :loading="props.stats.busy.value && pendingFooterAction === 'remind'"
        :disabled="!data || props.stats.busy.value || props.stats.loading.value || props.stats.remindChannels.value.length === 0"
        @click="handleRemind"
      >
        <template #icon>
          <BellRing aria-hidden="true" />
        </template>
        {{ needsReceipt ? t('page.system.announcement.stats.remindPending') : t('page.system.announcement.stats.remindAllUnread') }}
      </LoadingButton>
    </template>
  </FormDialog>
</template>

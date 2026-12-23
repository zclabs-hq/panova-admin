<script setup lang="ts">
import type { UseAnnouncementPageReturn } from '../composables/useAnnouncementPage'
import { Info, Pin, Plus } from '@lucide/vue'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { ConfirmDialog } from '@panova/framework/components/form'
import { MessageStatusBadge } from '@panova/framework/components/message'
import { PageMain } from '@panova/framework/components/page'
import { useDict } from '@panova/framework/composables/useDict'
import { ANNOUNCEMENT_STATUS, DICT_TYPE } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Button } from '@panova/ui/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { isPresent } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AnnouncementOperateSheet from './AnnouncementOperateSheet.vue'
import AnnouncementSearch from './AnnouncementSearch.vue'
import AnnouncementStatsDialog from './AnnouncementStatsDialog.vue'
import AnnouncementWithdrawDialog from './AnnouncementWithdrawDialog.vue'

// 公告管理页：公告列表、编辑抽屉、阅读情况、撤回和各类确认
defineOptions({ name: 'AnnouncementPage' })

const props = defineProps<Props>()

interface Props {
  /** 公告管理页状态 */
  ctx: UseAnnouncementPageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 公告状态字典 */
const statusDict = useDict(DICT_TYPE.ANNOUNCEMENT_STATUS)

/** 栏目名称 */
const sections = useDict(DICT_TYPE.ANNOUNCEMENT_SECTION)

/** 公告展示方式字典 */
const displayModeDict = useDict(DICT_TYPE.ANNOUNCEMENT_DISPLAY_MODE)

/** 当前分页表格 */
const table = computed(() => props.ctx.table)

/** 数据请求中的加载状态 */
const loading = computed(() => table.value.loading.value)
</script>

<template>
  <PageMain>
    <DataTableRoot class="h-full flex-1">
      <template #filter>
        <AnnouncementSearch :ctx="props.ctx" />
      </template>

      <template #toolbar>
        <DataTableToolbar :table="table.table" :loading="loading" @refresh="table.refresh">
          <template #actions>
            <Button v-if="authStore.hasPerm('sys:announcement:create')" size="sm" @click="props.ctx.editor.handleOpenCreateSheet()">
              <Plus class="size-4" aria-hidden="true" />
              {{ t('page.system.announcement.create') }}
            </Button>
          </template>
        </DataTableToolbar>
      </template>

      <DataTableTable :table="table.table" :loading="loading" @refresh="table.refresh">
        <!-- 标题：置顶图标和标题，下方是编号；预约发布失败时提示原因 -->
        <template #cell-subject="{ row }">
          <div class="col min-w-0 gap-0.5">
            <div class="row-inline min-w-0 gap-tight">
              <Pin v-if="row.topFlag" class="size-3.5 shrink-0 text-primary" :aria-label="t('page.system.announcement.top')" />
              <span class="truncate font-medium">{{ row.title }}</span>
            </div>
            <span class="truncate text-caption-muted" :class="isPresent(row.announcementNo) && 'font-mono'">
              {{ isPresent(row.announcementNo) ? row.announcementNo : t('page.system.announcement.noNumber') }}
            </span>
            <span v-if="row.publishError" class="truncate text-xs text-destructive" :title="row.publishError">
              {{ row.publishError }}
            </span>
          </div>
        </template>

        <template #cell-sectionCode="{ row }">
          <span v-if="row.sectionCode" :class="[BADGE_BASE_CLASS, sections.colorClass(row.sectionCode)]">
            {{ sections.label(row.sectionCode) }}
          </span>
          <span v-else class="text-muted-foreground">-</span>
        </template>

        <template #cell-status="{ row }">
          <Popover v-if="row.status === ANNOUNCEMENT_STATUS.WITHDRAWN">
            <PopoverTrigger as-child>
              <PlainButton
                :class="[BADGE_BASE_CLASS, statusDict.colorClass(row.status)]"
                class="cursor-pointer hover:bg-destructive/15"
                :aria-label="t('page.system.announcement.viewWithdrawReason')"
                :title="t('page.system.announcement.viewWithdrawReason')"
              >
                {{ statusDict.label(row.status) }}
                <Info class="size-3" aria-hidden="true" />
              </PlainButton>
            </PopoverTrigger>
            <PopoverContent
              class="max-h-80 w-80 max-w-viewport-shell overflow-y-auto p-base"
              :aria-label="t('page.system.announcement.withdrawReason')"
            >
              <dl class="col gap-base text-sm">
                <div class="col gap-tight">
                  <dt class="font-medium">
                    {{ t('page.system.announcement.withdrawReason') }}
                  </dt>
                  <dd class="wrap-anywhere whitespace-pre-wrap">
                    {{ row.withdrawReason || t('common.unset') }}
                  </dd>
                </div>
                <div v-if="row.withdrawnAt" class="col gap-tight">
                  <dt class="text-caption-muted">
                    {{ t('page.system.announcement.withdrawnAt') }}
                  </dt>
                  <dd class="text-caption-muted">
                    {{ formatDisplayDateTime(row.withdrawnAt) }}
                  </dd>
                </div>
              </dl>
            </PopoverContent>
          </Popover>
          <MessageStatusBadge
            v-else
            :label="statusDict.label(row.status)"
            :badge-class="statusDict.colorClass(row.status)"
          />
        </template>

        <template #cell-displayModes="{ row }">
          <div class="row-center flex-wrap gap-1">
            <span
              v-for="mode in row.displayModes"
              :key="mode"
              :class="BADGE_BASE_CLASS"
              class="shrink-0 bg-muted whitespace-nowrap text-muted-foreground"
            >
              {{ displayModeDict.label(mode) }}
            </span>
          </div>
        </template>

        <template #cell-actions="{ row }">
          <DataTableRowActions :row="row" :actions="props.ctx.rowActions.value" class="justify-center">
            <template #action-delete="action">
              <DataTableRowActionPopover :action="action" :ctx="props.ctx.remove.rowPopover(row)" />
            </template>
          </DataTableRowActions>
        </template>

        <template #context-menu="{ row }">
          <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
        </template>
      </DataTableTable>

      <template #pagination>
        <DataTablePagination :table="table.table" :loading="loading" />
      </template>
    </DataTableRoot>

    <AnnouncementOperateSheet :editor="props.ctx.editor" />
    <AnnouncementStatsDialog :stats="props.ctx.stats" />
    <AnnouncementWithdrawDialog :withdraw="props.ctx.withdraw" />
    <ConfirmDialog :ctx="props.ctx.publish.dialog" :title="t('page.system.announcement.publish')" />
    <ConfirmDialog :ctx="props.ctx.cancelSchedule.dialog" :title="t('page.system.announcement.cancelSchedule')" />
    <ConfirmDialog :ctx="props.ctx.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>

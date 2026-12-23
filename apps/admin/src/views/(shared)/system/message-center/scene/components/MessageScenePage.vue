<script setup lang="ts">
import type { UseMessageScenePageReturn } from '../composables/useMessageScenePage'
import {
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
  DataTableToolbarSelect,
} from '@panova/framework/components/data-table'
import { ConfirmDialog } from '@panova/framework/components/form'
import { sourceTagClass } from '@panova/framework/components/message'
import { PageMain } from '@panova/framework/components/page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, MESSAGE_CATEGORY } from '@panova/framework/enums'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { toEnumSearchValue, toStatusSearchValue } from '@panova/framework/lib/form'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { isEnumValue } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'
import { MessageTemplateOperateSheet } from '../../template'
import MessageSceneOperateSheet from './MessageSceneOperateSheet.vue'

// 消息场景页：列出代码注册的全部场景，编辑、恢复默认、关联与新建模板和预览接收人
defineOptions({ name: 'MessageScenePage' })

const props = defineProps<Props>()

interface Props {
  /** 页面状态 */
  ctx: UseMessageScenePageReturn
}

const { t } = useI18n()

/** 启停状态字典 */
const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

/** 工具栏正在编辑的搜索条件 */
const { searchParams } = props.ctx
</script>

<template>
  <PageMain>
    <DataTableRoot class="h-full flex-1">
      <template #toolbar>
        <DataTableToolbar
          v-model:search="searchParams.keyword"
          :table="props.ctx.table.table"
          :loading="props.ctx.loading.value"
          :search-placeholder="t('page.system.messageScene.keywordPlaceholder')"
          @search="props.ctx.search"
          @refresh="props.ctx.refresh"
        >
          <template #actions>
            <DataTableToolbarSelect
              :label="t('page.system.messageScene.column.category')"
              :model-value="searchParams.category"
              :options="props.ctx.categoryOptions.value"
              :parse="(value) => toEnumSearchValue(value, item => isEnumValue(MESSAGE_CATEGORY, item))"
              @update:model-value="(category) => props.ctx.updateSearchParams({ category })"
            />
            <DataTableToolbarSelect
              class="w-40"
              :label="t('common.status')"
              :model-value="searchParams.status"
              :options="props.ctx.statusOptions.value"
              :parse="toStatusSearchValue"
              @update:model-value="(status) => props.ctx.updateSearchParams({ status })"
            />
          </template>
        </DataTableToolbar>
      </template>

      <DataTableTable
        :table="props.ctx.table.table"
        :loading="props.ctx.loading.value"
        :show-footer="false"
        @refresh="props.ctx.refresh"
      >
        <template #cell-customized="{ row }">
          <span
            :class="[BADGE_BASE_CLASS, sourceTagClass(row.customized)]"
          >
            {{ row.customized ? t('page.system.messageScene.source.customized') : t('page.system.messageScene.source.default') }}
          </span>
        </template>

        <template #cell-status="{ row }">
          <div class="row-inline gap-tight">
            <component :is="renderDictBadge(statusDict, row.effectiveStatus)" />
            <span v-if="row.effectiveStatus !== row.status" class="text-caption-muted">
              {{ t('page.system.messageScene.platformDisabled') }}
            </span>
          </div>
        </template>

        <template #cell-actions="{ row }">
          <DataTableRowActions :row="row" :actions="props.ctx.rowActions" class="justify-center" />
        </template>

        <template #context-menu="{ row }">
          <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions" />
        </template>
      </DataTableTable>
    </DataTableRoot>

    <MessageSceneOperateSheet :ctx="props.ctx" />
    <MessageTemplateOperateSheet :editor="props.ctx.templateEditor" />
    <ConfirmDialog :ctx="props.ctx.restore.dialog" :title="t('common.resetDefaults')" />
  </PageMain>
</template>

<script setup lang="ts">
import type { UseMessageTemplatePageReturn } from '../composables/useMessageTemplatePage'
import {
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
  DataTableToolbarSelect,
} from '@panova/framework/components/data-table'
import { ConfirmDialog } from '@panova/framework/components/form'
import { sourceTagClass } from '@panova/framework/components/message'
import { PageMain } from '@panova/framework/components/page'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { toInputString } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'
import MessageTemplateOperateSheet from './MessageTemplateOperateSheet.vue'

// 消息模板页：列出当前工作区的模板及关联它的场景，编辑内容、预览和删除；测试发送在编辑抽屉中
defineOptions({ name: 'MessageTemplatePage' })

const props = defineProps<Props>()

interface Props {
  /** 页面状态 */
  ctx: UseMessageTemplatePageReturn
}

const { t } = useI18n()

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
          :search-placeholder="t('page.system.messageTemplate.keywordPlaceholder')"
          @search="props.ctx.search"
          @refresh="props.ctx.refresh"
        >
          <template #actions>
            <DataTableToolbarSelect
              class="w-56"
              :label="t('page.system.messageTemplate.column.scenes')"
              :model-value="searchParams.sceneCode"
              :options="props.ctx.sceneOptions.value"
              :parse="toInputString"
              @update:model-value="(sceneCode) => props.ctx.updateSearchParams({ sceneCode })"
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
        <template #cell-scenes="{ row }">
          <span v-if="row.scenes.length === 0" class="text-description-muted">
            {{ t('page.system.messageTemplate.unlinked') }}
          </span>
          <div v-else class="row flex-wrap gap-tight">
            <span
              v-for="scene in row.scenes"
              :key="scene.sceneCode"
              :class="[BADGE_BASE_CLASS, sourceTagClass(scene.defaultTemplate)]"
              :title="scene.defaultTemplate ? t('page.system.messageTemplate.defaultSceneHint') : scene.sceneCode"
            >
              {{ scene.sceneName }}
              <template v-if="scene.defaultTemplate">{{ t('page.system.messageTemplate.defaultMark') }}</template>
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
    </DataTableRoot>

    <MessageTemplateOperateSheet :editor="props.ctx.editor" />
    <ConfirmDialog :ctx="props.ctx.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>

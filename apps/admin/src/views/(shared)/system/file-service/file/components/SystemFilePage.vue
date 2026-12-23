<script setup lang="ts">
import type { Component } from 'vue'
import { ChevronRight, Cloud, Database, Files, HardDrive, RotateCw } from '@lucide/vue'
import { getFileTypeAppearance } from '@panova/framework/components/business-file'
import { ConfirmDialog } from '@panova/framework/components/form'
import { AsidePanel, PageMain, PanelSelectRow } from '@panova/framework/components/page'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@panova/ui/components/ui/collapsible'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useViewport } from '@panova/utils/composables/useViewport'
import { EMPTY_VALUE_PLACEHOLDER, joinDisplayParts } from '@panova/utils/display'
import { formatFileSize } from '@panova/utils/file'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFilePage } from '../composables/useFilePage'
import FileBrowser from './FileBrowser.vue'
import FilePreviewSheet from './FilePreviewSheet.vue'
import FileShareSheet from './FileShareSheet.vue'
import FileUsageSummary from './FileUsageSummary.vue'

// 平台和租户共用的文件管理页面
defineOptions({
  name: 'SystemFilePage',
})

const props = defineProps<{
  /** 当前工作区的表格标识 */
  tableKey: string
}>()

const { t } = useI18n()

/** 页面状态和操作 */
const ctx = useFilePage(props.tableKey)

/** 存储类型对应的图标 */
const storageIcons: Record<string, Component> = {
  local: HardDrive,
  s3: Cloud,
}

/** 与页面两栏布局使用同一断点 */
const { isCompact } = useViewport()

/** 窄屏筛选面板默认收起，把高度留给文件列表 */
const filterVisibility = useBoolean()

/** 宽屏始终展开，窄屏保留用户的展开状态 */
const filtersExpanded = computed(() => !isCompact.value || filterVisibility.state.value)

/** 收起时在标题旁显示当前分类和存储，已生效的筛选不会被藏起来 */
const filterSummary = computed(() => {
  const params = ctx.table.searchParams.value

  return joinDisplayParts([
    ctx.typeOptions.value.find(option => option.value === params.fileType)?.label,
    ctx.storageOptions.value.find(option => option.value === params.storageCode)?.label,
  ])
})
</script>

<template>
  <PageMain class="min-h-0 gap-base">
    <div class="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-tight lg:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-1 lg:gap-base">
      <!-- 窄屏筛选面板默认收起，标题旁显示当前分类和存储，展开后最多占三分之一屏高 -->
      <Collapsible :open="filtersExpanded" as-child @update:open="filterVisibility.setValue">
        <AsidePanel
          :title="t('file.filters')" class="h-auto max-h-[35dvh] min-h-0 lg:h-full lg:max-h-none"
          :header-class="filtersExpanded ? undefined : 'border-b-0'"
          :content-class="filtersExpanded ? 'pt-base' : 'pb-0'"
        >
          <template #header>
            <div class="row min-w-0 gap-tight">
              <h2 class="shrink-0 text-title-compact">
                {{ t('file.filters') }}
              </h2>
              <span v-if="!filtersExpanded" class="truncate text-caption-muted" :title="filterSummary">{{ filterSummary }}</span>
            </div>
          </template>
          <template #actions>
            <div class="row shrink-0 gap-1">
              <ActionIconButton
                :label="t('common.refresh')" :loading="ctx.overviewLoading.value"
                @click="ctx.refreshOverview"
              >
                <RotateCw class="size-4" aria-hidden="true" />
              </ActionIconButton>
              <CollapsibleTrigger v-if="isCompact" as-child>
                <ActionIconButton :label="t(filtersExpanded ? 'dataTable.collapse' : 'dataTable.expand')">
                  <ChevronRight aria-hidden="true" class="transition-transform motion-reduce:transition-none" :class="filtersExpanded && 'rotate-90'" />
                </ActionIconButton>
              </CollapsibleTrigger>
            </div>
          </template>
          <CollapsibleContent class="col h-full gap-base motion-reduce:animate-none">
            <fieldset class="min-w-0 shrink-0">
              <legend class="sr-only">
                {{ t('file.type') }}
              </legend>
              <div class="grid grid-cols-3 gap-1 lg:grid-cols-1 lg:gap-0.5">
                <PanelSelectRow
                  v-for="option in ctx.typeOptions.value" :key="option.value"
                  :stacked="false"
                  :selected="ctx.table.searchParams.value.fileType === option.value"
                  @select="ctx.table.updateSearchParams({ fileType: option.value })"
                >
                  <Files v-if="option.value === ''" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <component :is="getFileTypeAppearance(option.value).icon" v-else :class="cn('size-4 shrink-0', getFileTypeAppearance(option.value).textClass)" aria-hidden="true" />
                  <span class="truncate" :title="option.label">{{ option.label }}</span>
                  <span class="ml-auto shrink-0 text-caption-muted">{{ ctx.overview.data.value ? option.count : EMPTY_VALUE_PLACEHOLDER }}</span>
                </PanelSelectRow>
              </div>
            </fieldset>
            <fieldset class="min-w-0 shrink-0 border-t pt-base">
              <legend class="sr-only">
                {{ t('file.storage') }}
              </legend>
              <div class="grid grid-cols-2 gap-1 lg:grid-cols-1">
                <PanelSelectRow
                  v-for="option in ctx.storageOptions.value" :key="option.value"
                  :selected="ctx.table.searchParams.value.storageCode === option.value"
                  @select="ctx.table.updateSearchParams({ storageCode: option.value })"
                >
                  <component :is="storageIcons[option.provider] ?? Database" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span class="col min-w-0 flex-1 gap-0.5">
                    <span class="row-between gap-tight">
                      <span class="truncate" :title="option.label">{{ option.label }}</span>
                      <span class="shrink-0 text-xs">{{ ctx.overview.data.value ? formatFileSize(option.sizeBytes) : EMPTY_VALUE_PLACEHOLDER }}</span>
                    </span>
                    <span class="text-caption-muted">{{ ctx.overview.data.value ? t('file.fileCount', { count: option.count }) : EMPTY_VALUE_PLACEHOLDER }}</span>
                  </span>
                </PanelSelectRow>
              </div>
            </fieldset>
            <FileUsageSummary :ctx="ctx" class="mt-auto shrink-0" />
          </CollapsibleContent>
        </AsidePanel>
      </Collapsible>
      <FileBrowser :ctx="ctx" />
    </div>
    <FilePreviewSheet :ctx="ctx" />
    <FileShareSheet :ctx="ctx" />
    <ConfirmDialog :ctx="ctx.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>

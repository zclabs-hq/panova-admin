<script setup lang="ts">
import type { SystemFileResult } from '@panova/framework/service/api'
import type { Component } from 'vue'
import type { AttachmentViewMode, BusinessAttachmentContext } from '../useBusinessAttachment'
import type { FileTypeAppearance } from '../utils/file-appearance'
import { Download, Eye, FileArchive, LayoutGrid, List, Paperclip, Search, Trash } from '@lucide/vue'
import { EmptyState } from '@panova/framework/components/feedback'
import { formatCompactDateTime, formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { TriStateCheckbox } from '@panova/ui/components/ui-ext/tri-state-checkbox'
import { Avatar, AvatarFallback, AvatarImage } from '@panova/ui/components/ui/avatar'
import { Button } from '@panova/ui/components/ui/button'
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { Label } from '@panova/ui/components/ui/label'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { toDisplayText } from '@panova/utils/display'
import { formatFileSize } from '@panova/utils/file'
import { createReusableTemplate } from '@vueuse/core'
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { canPreviewFile } from '../composables/useFilePreview'
import { getFileAppearance } from '../utils/file-appearance'

/** 附件弹框右栏接收的参数 */
interface Props {
  /** 附件弹框的状态和操作 */
  ctx: BusinessAttachmentContext
}

// 附件弹框右栏：按附件类型分页签，搜索，列表与网格切换，多选后在表头打包下载或删除
defineOptions({ name: 'AttachmentFileBrowser' })

const props = defineProps<Props>()

const { t } = useI18n()

// 复用模板的参数只供模板读取，用 inheritAttrs: false 避免自动写到渲染出的元素上

/** 列表视图和网格视图共用的缩略图：有缩略图显示图片，没有时显示文件类型图标 */
const [DefineFileThumbnail, ReuseFileThumbnail] = createReusableTemplate<{
  file: SystemFileResult
  appearance: FileTypeAppearance
  avatarClass: string
  iconClass: string
}>({ inheritAttrs: false })

/** 列表视图和网格视图共用的单个附件下载、删除按钮 */
const [DefineFileActions, ReuseFileActions] = createReusableTemplate<{ file: SystemFileResult }>({ inheritAttrs: false })

/** 列表视图的列宽，表头和每一行共用，勾选框与各列才能上下对齐；小屏不显示上传人和上传时间 */
const LIST_COLUMNS = 'grid-cols-[1rem_minmax(0,1fr)_5rem_4.5rem_6rem] sm:grid-cols-[1rem_minmax(0,1fr)_5rem_4.5rem_5rem_4.5rem_6rem]'

/** 全选勾选框的 ID，网格视图的“全选”文字点击时联动 */
const selectAllId = useId()

/** 页签行是否占一行：附件类型读取中或业务声明了附件类型；否则搜索框上移到这一行 */
const hasTabsRow = computed(() => props.ctx.optionsQuery.isPending.value || props.ctx.categoryTabs.value.length > 0)

/** 是否为列表视图 */
const isListView = computed(() => props.ctx.viewMode.value === 'list')

/** 视图切换按钮 */
const viewModes = computed<{ value: AttachmentViewMode, label: string, icon: Component }[]>(() => [
  {
    value: 'list',
    label: t('file.attachment.listView'),
    icon: List,
  },
  {
    value: 'grid',
    label: t('file.attachment.gridView'),
    icon: LayoutGrid,
  },
])

/** 当前列表的勾选状态：全部、部分或未勾选 */
const visibleChecked = computed<boolean | 'indeterminate'>(() => {
  const checked = props.ctx.visibleFiles.value.filter(isSelected).length

  if (checked === 0) {
    return false
  }
  return checked === props.ctx.visibleFiles.value.length
    ? true
    : 'indeterminate'
})

/**
 * 附件类型的显示名称，没有类型或类型已不在业务声明中时为空
 * @param file 附件
 */
function categoryLabel(file: SystemFileResult) {
  return file.category
    ? props.ctx.categoryNames.value.get(file.category)
    : undefined
}

/**
 * 判断附件是否已勾选
 * @param file 附件
 */
function isSelected(file: SystemFileResult) {
  return props.ctx.selectedIds.value.includes(file.id)
}

/**
 * 点击整行或整张卡片时切换勾选
 * @param file 附件
 */
function toggleFile(file: SystemFileResult) {
  props.ctx.toggleSelect(file.id, !isSelected(file))
}
</script>

<template>
  <!-- 固定高度：加载、上传、勾选和删除时弹框大小不变 -->
  <div class="col h-[min(40rem,calc(85vh-8rem))] min-h-0 min-w-0 gap-tight">
    <DefineFileThumbnail v-slot="{ file, appearance, avatarClass, iconClass }">
      <Avatar :class="avatarClass">
        <AvatarImage
          v-if="props.ctx.thumbnails.value[file.id]"
          :src="props.ctx.thumbnails.value[file.id]!"
          :alt="file.originalName"
          class="object-cover"
        />
        <AvatarFallback :class="cn('rounded-md', appearance.tone)">
          <component :is="appearance.icon" :class="iconClass" aria-hidden="true" />
        </AvatarFallback>
      </Avatar>
    </DefineFileThumbnail>

    <DefineFileActions v-slot="{ file }">
      <ActionIconButton v-if="canPreviewFile(file)" :label="t('file.preview')" @click="props.ctx.preview.show(file)">
        <Eye aria-hidden="true" />
      </ActionIconButton>
      <ActionIconButton
        :label="t('file.download')"
        :loading="props.ctx.downloadingId.value === file.id"
        @click="props.ctx.download(file)"
      >
        <Download aria-hidden="true" />
      </ActionIconButton>
      <ActionIconButton
        v-if="props.ctx.canDelete.value"
        :label="t('common.delete')"
        variant="destructive"
        @click="props.ctx.remove.handleOpenDialog(file)"
      >
        <Trash aria-hidden="true" />
      </ActionIconButton>
    </DefineFileActions>

    <!-- 第一行页签、第二行搜索，视图切换固定在第一行右端；没有页签时搜索框排到第一行 -->
    <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-tight">
      <Skeleton v-if="props.ctx.optionsQuery.isPending.value" class="h-control w-full max-w-80" />
      <Tabs
        v-else-if="props.ctx.categoryTabs.value.length"
        class="min-w-0"
        :model-value="props.ctx.activeCategory.value"
        @update:model-value="value => props.ctx.setActiveCategory(String(value))"
      >
        <TabsList class="scrollbar-none tabs-list-compact max-w-full justify-start overflow-x-auto">
          <TabsTrigger
            v-for="tab in props.ctx.categoryTabs.value"
            :key="tab.value"
            :value="tab.value"
            class="tabs-trigger-compact flex-none"
          >
            {{ tab.label }}
            <span class="text-caption-muted">{{ tab.count }}</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <TextInput
        :model-value="props.ctx.keyword.value"
        size="sm"
        :class="cn('min-w-0', hasTabsRow && 'order-last col-span-2')"
        :placeholder="t('file.attachment.searchPlaceholder')"
        @update:model-value="value => props.ctx.setKeyword(String(value ?? ''))"
      >
        <template #prefix>
          <Search class="size-4 text-muted-foreground" aria-hidden="true" />
        </template>
      </TextInput>
      <div class="row gap-1">
        <ActionIconButton
          v-for="mode in viewModes"
          :key="mode.value"
          :label="mode.label"
          :tight="false"
          :aria-pressed="props.ctx.viewMode.value === mode.value"
          class="table-action-state"
          @click="props.ctx.setViewMode(mode.value)"
        >
          <component :is="mode.icon" aria-hidden="true" />
        </ActionIconButton>
      </div>
    </div>

    <div class="scroll-y-fill">
      <div v-if="props.ctx.query.isPending.value" aria-hidden="true">
        <div class="h-control border-b divider-soft" />
        <div v-for="index in 5" :key="index" class="row gap-tight border-b divider-soft p-tight">
          <Skeleton class="size-4 shrink-0 rounded-sm" />
          <Skeleton class="size-8 shrink-0 rounded-md" />
          <Skeleton class="h-4 flex-1" />
        </div>
      </div>

      <div v-else-if="props.ctx.query.isError.value" class="col h-full items-center justify-center gap-base">
        <EmptyState :text="t('file.attachment.loadFailed')" class="h-auto w-full py-loose" />
        <Button type="button" variant="outline" size="sm" @click="props.ctx.query.refetch()">
          {{ t('common.retry') }}
        </Button>
      </div>

      <EmptyState
        v-else-if="props.ctx.visibleFiles.value.length === 0"
        :text="props.ctx.files.value.length ? t('file.attachment.noMatch') : t('file.attachment.empty')"
        :icon="Paperclip"
        class="h-full"
      />

      <div v-else :role="isListView ? 'table' : undefined" :aria-label="t('file.attachment.title')">
        <!-- 表头固定在顶部，勾选后在原位置换成选择栏，高度不变，搜索框和列表都不移动 -->
        <div
          :role="isListView ? 'row' : undefined"
          :class="cn(
            'sticky top-0 z-10 h-control items-center border-b divider-soft bg-background px-tight text-label-muted',
            isListView ? ['grid gap-x-base', LIST_COLUMNS] : 'row gap-tight',
          )"
        >
          <span :role="isListView ? 'columnheader' : undefined" class="row">
            <TriStateCheckbox
              :id="selectAllId"
              :model-value="visibleChecked"
              :aria-label="t('file.attachment.selectAll')"
              @update:model-value="value => props.ctx.toggleSelectVisible(value === true)"
            />
          </span>
          <div v-if="props.ctx.selectedFiles.value.length" class="[grid-column:2/-1] row-between min-w-0 flex-1 gap-tight">
            <span class="min-w-0 truncate text-sm font-medium text-foreground">{{ props.ctx.selectionSummary.value }}</span>
            <div class="row shrink-0 gap-1">
              <LoadingButton
                variant="ghost"
                size="sm"
                class="h-control-tight text-xs"
                :loading="props.ctx.zipping.value"
                @click="props.ctx.zipSelected()"
              >
                <template #icon>
                  <FileArchive aria-hidden="true" />
                </template>
                {{ t('file.attachment.zipDownload') }}
              </LoadingButton>
              <Button
                v-if="props.ctx.canDelete.value"
                variant="ghost"
                size="sm"
                class="h-control-tight danger-action-state text-xs"
                @click="props.ctx.remove.handleOpenSelectedDialog()"
              >
                <Trash class="size-3.5" aria-hidden="true" />
                {{ t('common.delete') }}
              </Button>
              <Button variant="ghost" size="sm" class="h-control-tight text-xs" @click="props.ctx.clearSelection()">
                {{ t('file.attachment.clearSelection') }}
              </Button>
            </div>
          </div>
          <template v-else-if="isListView">
            <span role="columnheader">{{ t('file.name') }}</span>
            <span role="columnheader">{{ t('file.attachment.categoryPlaceholder') }}</span>
            <span role="columnheader" class="text-right">{{ t('file.size') }}</span>
            <span role="columnheader" class="hidden sm:block">{{ t('file.attachment.uploader') }}</span>
            <span role="columnheader" class="hidden sm:block">{{ t('file.uploadedAt') }}</span>
            <span role="columnheader" class="sr-only">{{ t('common.actions') }}</span>
          </template>
          <Label v-else :for="selectAllId" class="text-xs font-normal text-muted-foreground">{{ t('file.attachment.selectAll') }}</Label>
        </div>

        <!-- 列表视图：行之间用细线分隔，点击整行切换勾选 -->
        <template v-if="isListView">
          <div
            v-for="file in props.ctx.visibleFiles.value"
            :key="file.id"
            role="row"
            :aria-selected="isSelected(file)"
            :class="cn(
              'group grid cursor-pointer items-center gap-x-base border-b divider-soft p-tight transition-colors hover:bg-accent',
              LIST_COLUMNS,
              isSelected(file) && 'bg-selection hover:bg-selection',
            )"
            @click="toggleFile(file)"
          >
            <span role="cell" class="row" @click.stop>
              <Checkbox
                :model-value="isSelected(file)"
                :aria-label="file.originalName"
                @update:model-value="value => props.ctx.toggleSelect(file.id, value === true)"
              />
            </span>
            <span role="cell" class="row min-w-0 gap-tight">
              <ReuseFileThumbnail
                :file="file"
                :appearance="getFileAppearance(file)"
                avatar-class="size-8 shrink-0 rounded-md"
                icon-class="size-4"
              />
              <span class="truncate text-sm font-medium" :title="file.originalName">{{ file.originalName }}</span>
            </span>
            <span role="cell" class="min-w-0">
              <span v-if="categoryLabel(file)" :class="cn(BADGE_BASE_CLASS, 'max-w-full bg-muted text-muted-foreground')">
                <span class="truncate">{{ categoryLabel(file) }}</span>
              </span>
              <span v-else class="text-caption-muted">{{ toDisplayText(undefined) }}</span>
            </span>
            <span role="cell" class="text-right text-caption-muted">{{ formatFileSize(file.sizeBytes) }}</span>
            <span role="cell" class="hidden truncate text-caption-muted sm:block">{{ toDisplayText(file.createdByName) }}</span>
            <span role="cell" class="hidden text-caption-muted sm:block" :title="formatDisplayDateTime(file.createdAt)">
              {{ formatCompactDateTime(file.createdAt) }}
            </span>
            <span role="cell" class="row-hover-actions justify-end" @click.stop>
              <ReuseFileActions :file="file" />
            </span>
          </div>
        </template>

        <!-- 网格视图：点击整张卡片切换勾选，左上角勾选框在缩略图上层 -->
        <ul v-else class="grid grid-cols-3 gap-tight pt-tight sm:grid-cols-4">
          <li
            v-for="file in props.ctx.visibleFiles.value"
            :key="file.id"
            :aria-selected="isSelected(file)"
            :class="cn(
              'group relative col cursor-pointer gap-1 rounded-md border p-tight transition-colors hover:bg-accent',
              isSelected(file) && 'border-primary bg-selection hover:bg-selection',
            )"
            @click="toggleFile(file)"
          >
            <ReuseFileThumbnail
              :file="file"
              :appearance="getFileAppearance(file)"
              avatar-class="aspect-square size-auto w-full rounded-md"
              icon-class="size-8"
            />
            <Checkbox
              class="absolute top-tight left-tight z-10 bg-background"
              :model-value="isSelected(file)"
              :aria-label="file.originalName"
              @click.stop
              @update:model-value="value => props.ctx.toggleSelect(file.id, value === true)"
            />
            <span class="truncate text-xs font-medium" :title="file.originalName">{{ file.originalName }}</span>
            <span class="truncate text-caption-muted">{{ formatFileSize(file.sizeBytes) }}</span>
            <div class="absolute top-tight right-tight z-10 row-hover-actions rounded-md bg-background" @click.stop>
              <ReuseFileActions :file="file" />
            </div>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { FilterViewType } from '@panova/framework/service/api'
import { Bookmark, Check, ChevronDown, LoaderCircle, Save, Star, Trash } from '@lucide/vue'
import { ConfirmDialog } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, isEnabled } from '@panova/framework/enums'
import { PopoverCommand } from '@panova/ui/components/ui-ext/popover-command'
import { Button } from '@panova/ui/components/ui/button'
import {
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from '@panova/ui/components/ui/command'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { injectTableFilterContext } from '../composables/useTableFilterContext'

// 个人筛选视图：应用、另存、覆盖、设默认和删除
defineOptions({ name: 'FilterViewMenu' })

const { t } = useI18n()

/** 筛选视图类型字典 */
const viewTypeDict = useDict(DICT_TYPE.FILTER_VIEW_TYPE)

/** 当前表格的视图和筛选状态 */
const ctx = injectTableFilterContext()

/** 删除当前视图前的确认框状态 */
const { state: removeConfirmOpen, setTrue: openRemoveConfirm, setValue: setRemoveConfirmOpen } = useBoolean()

/** 个人视图名称的搜索词 */
const keyword = shallowRef('')

/** 按名称筛选可选个人视图 */
const filteredViews = computed(() => {
  const normalized = keyword.value.trim().toLocaleLowerCase()

  return normalized.length === 0
    ? ctx.views.value
    : ctx.views.value.filter(view => view.name.toLocaleLowerCase().includes(normalized))
})

/** 删除确认框显示当前视图名称 */
const removeConfirmMessage = computed(() => t('advancedFilter.deleteViewConfirmMessage', {
  name: ctx.activeView.value?.name ?? '',
}))

/** 确认后执行删除；保存中由上下文的 saving 状态阻止重复提交 */
async function handleRemoveConfirm() {
  if (await ctx.removeView()) {
    setRemoveConfirmOpen(false)
  }
}

/**
 * 点选一条视图后立刻应用，并关掉弹出层
 *
 * @param viewId 个人视图主键
 * @param close 关闭弹出层
 */
function handleApplyView(viewId: string, close: () => void) {
  ctx.applyView(viewId)
  close()
}

/**
 * 关闭菜单后打开另存为表单
 * @param close 关闭视图操作弹层的回调
 */
function handleSaveAs(close: () => void) {
  close()
  ctx.setSaveOpen(true)
}

/**
 * 关闭菜单后覆盖当前视图
 * @param close 关闭视图操作弹层的回调
 */
function handleOverwrite(close: () => void) {
  close()
  void ctx.overwrite()
}

/**
 * 视图列表右侧的模式文案，基础/高级字数接近，靠右对齐便于比较
 * @param viewType 个人视图保存的筛选模式
 */
function viewTypeLabel(viewType: FilterViewType) {
  return viewTypeDict.label(viewType)
}
</script>

<template>
  <div class="shrink-0">
    <PopoverCommand
      :search-placeholder="t('advancedFilter.selectSavedView')"
      content-class="w-64"
      @search="value => keyword = value"
    >
      <template #trigger="{ open }">
        <Button
          type="button"
          variant="outline"
          size="sm"
          role="combobox"
          :aria-expanded="open"
          class="h-control w-36 min-w-0 justify-between px-tight font-normal has-[>svg]:px-tight"
          :disabled="ctx.saving.value"
          :aria-label="t('advancedFilter.savedViewActions')"
        >
          <span class="row min-w-0 gap-tight">
            <Bookmark class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span class="truncate">
              {{ ctx.activeView.value?.name ?? t('advancedFilter.filterViews') }}
            </span>
            <span
              v-if="ctx.modified.value"
              class="size-2 shrink-0 rounded-full bg-warning"
              :title="t('advancedFilter.modified')"
            >
              <span class="sr-only">{{ t('advancedFilter.modified') }}</span>
            </span>
          </span>
          <LoaderCircle v-if="ctx.saving.value" class="size-3.5 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
          <ChevronDown v-else class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Button>
      </template>
      <template #default="{ close }">
        <CommandGroup v-if="filteredViews.length > 0" class="option-list p-0">
          <CommandItem
            v-for="view in filteredViews"
            :key="view.id"
            :value="view.name"
            :disabled="ctx.saving.value"
            :class="cn('select-option-row', view.id === ctx.activeView.value?.id && 'option-row-selected')"
            @select="handleApplyView(view.id, close)"
          >
            <Check
              class="shrink-0"
              :class="view.id === ctx.activeView.value?.id ? 'opacity-100' : 'opacity-0'"
              aria-hidden="true"
            />
            <span class="row min-w-0 flex-1 gap-tight">
              <span class="row min-w-0 flex-1 gap-tight">
                <span class="min-w-0 truncate">{{ view.name }}</span>
                <span
                  v-if="!view.compatible"
                  class="shrink-0 text-xs text-destructive"
                >
                  {{ t('advancedFilter.incompatible') }}
                </span>
              </span>
              <span v-if="ctx.allowsAdvanced" class="shrink-0 text-caption-muted">
                {{ viewTypeLabel(view.viewType) }}
              </span>
              <span class="row size-3.5 shrink-0">
                <Star
                  v-if="isEnabled(view.defaultFlag)"
                  class="size-3.5 fill-current text-primary"
                  aria-hidden="true"
                />
              </span>
            </span>
          </CommandItem>
        </CommandGroup>
        <div v-if="filteredViews.length === 0" class="px-tight py-1.5 text-center text-caption-muted">
          {{ t('common.empty') }}
        </div>
        <CommandSeparator class="my-1" />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="h-control-tight w-full justify-start px-tight has-[>svg]:px-tight"
          :disabled="ctx.saving.value"
          @click="handleSaveAs(close)"
        >
          <Save aria-hidden="true" />
          {{ t('advancedFilter.saveAs') }}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="h-control-tight w-full justify-start px-tight has-[>svg]:px-tight"
          :disabled="ctx.activeView.value == null || !ctx.modified.value || ctx.saving.value"
          @click="handleOverwrite(close)"
        >
          <Save aria-hidden="true" />
          {{ t('advancedFilter.overwriteView') }}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="h-control-tight w-full justify-start px-tight has-[>svg]:px-tight"
          :disabled="ctx.activeView.value == null || ctx.saving.value"
          @click="ctx.setDefaultView"
        >
          <Star aria-hidden="true" />
          {{ t('advancedFilter.setDefaultView') }}
        </Button>
        <CommandSeparator class="my-1" />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="h-control-tight w-full danger-action-state justify-start px-tight has-[>svg]:px-tight"
          :disabled="ctx.activeView.value == null || ctx.saving.value"
          @click="close(); openRemoveConfirm()"
        >
          <Trash aria-hidden="true" />
          {{ t('advancedFilter.deleteView') }}
        </Button>
      </template>
    </PopoverCommand>

    <ConfirmDialog
      :open="removeConfirmOpen"
      :title="t('advancedFilter.deleteViewConfirmTitle')"
      :message="removeConfirmMessage"
      :loading="ctx.saving.value"
      @update:open="setRemoveConfirmOpen"
      @confirm="handleRemoveConfirm"
    />
  </div>
</template>

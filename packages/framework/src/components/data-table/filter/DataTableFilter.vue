<script setup lang="ts">
import type { TableFilterContext } from './types'
import { CircleExclamationPoint, ListFilter, RotateCcw } from '@lucide/vue'
import { FormDialog, FormField } from '@panova/framework/components/form'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { FILTER_VIEW_TYPE } from '@panova/framework/enums'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { Button } from '@panova/ui/components/ui/button'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useViewport } from '@panova/utils/composables/useViewport'
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import AdvancedFilterPanel from './components/AdvancedFilterPanel.vue'
import BasicFilterBar from './components/BasicFilterBar.vue'
import CustomFilterBar from './components/CustomFilterBar.vue'
import FilterBarActions from './components/FilterBarActions.vue'
import FilterFieldPicker from './components/FilterFieldPicker.vue'
import { provideTableFilterContext } from './composables/useTableFilterContext'
import { FILTER_NARROW_FIELD_LIMIT } from './constants'

// 页面筛选：custom 用手写插槽，basic / advanced 读后端注册字段
defineOptions({ name: 'DataTableFilter' })

const props = withDefaults(defineProps<{
  /** 已注册筛选字段时的上下文；不传则为 custom 档 */
  ctx?: TableFilterContext
  /** 嵌入业务筛选面板时去掉自身的外层内边距 */
  embedded?: boolean
}>(), {
  embedded: false,
})

const emit = defineEmits<{
  /** 向业务页面提交当前筛选 */
  search: []
  /** 请求业务页面恢复默认筛选和排序 */
  reset: []
}>()

/** custom 档的筛选字段由业务页面提供 */
defineSlots<{
  /** custom 档的手写字段 */
  default?: () => unknown
}>()

const { t } = useI18n()

// 基础栏、添加条件等内部组件从这里读取上下文；custom 档没有上下文
if (props.ctx != null) {
  provideTableFilterContext(props.ctx)
}

/** 只有已填条件或个人视图时才能重置 */
const canReset = computed(() => {
  const ctx = props.ctx

  return ctx != null && (ctx.hasFilledConditions.value || ctx.hasUnappliedDraft.value || ctx.activeView.value != null)
})

/** 筛选栏在 md 以下单列排列，每个字段独占一行 */
const { isMobile: isNarrow } = useViewport()

/** 窄屏下超出默认数量的字段是否展开 */
const { state: narrowExpanded, toggle: toggleNarrowExpanded } = useBoolean()

/** 窄屏字段较多时才需要展开按钮 */
const canCollapseFields = computed(() => isNarrow.value && (props.ctx?.visibleFields.value.length ?? 0) > FILTER_NARROW_FIELD_LIMIT)

/** 基础筛选栏本次显示的字段数，不限制时为 undefined */
const basicFieldLimit = computed(() => canCollapseFields.value && !narrowExpanded.value
  ? FILTER_NARROW_FIELD_LIMIT
  : undefined)

/** 收起的字段里已填写的条件数，显示在展开按钮上，避免看不到已生效的条件 */
const hiddenFilledCount = computed(() => {
  const ctx = props.ctx

  if (ctx == null || basicFieldLimit.value == null) {
    return 0
  }
  return ctx.visibleFields.value
    .slice(basicFieldLimit.value)
    .filter(field => ctx.hasBasicFieldValue(field.fieldKey))
    .length
})

/** 基础筛选应用交给业务表格处理 */
function handleBasicSearch() {
  if (props.ctx == null || !props.ctx.applyBasicFilter()) {
    return
  }
  emit('search')
}

/** 高级筛选应用交给业务表格处理 */
function handleAdvancedApply() {
  if (props.ctx == null || !props.ctx.applyAdvancedFilter()) {
    return
  }
  emit('search')
}

/** 表单关联控件的稳定 ID */
const formId = useId()

/** 名称为空或正在保存时不能确认 */
const saveConfirmDisabled = computed(() => props.ctx == null
  || props.ctx.saveName.value.trim().length === 0
  || props.ctx.saving.value)
</script>

<template>
  <CustomFilterBar
    v-if="props.ctx == null"
    :data-tour="TOUR_ANCHOR.TABLE_FILTER"
    @search="emit('search')"
    @reset="emit('reset')"
  >
    <slot />
  </CustomFilterBar>

  <div v-else :data-tour="TOUR_ANCHOR.TABLE_FILTER" :class="cn('col min-w-0 gap-tight', !props.embedded && 'px-tight py-1')">
    <div v-if="props.ctx.metadataLoading.value" class="row flex-wrap gap-tight">
      <Skeleton class="h-control w-44" />
      <Skeleton class="h-control w-28" />
      <Skeleton class="h-control w-56" />
    </div>

    <template v-else-if="props.ctx.metadataError.value == null">
      <div
        v-if="props.ctx.mode.value === FILTER_VIEW_TYPE.BASIC"
        class="flex w-full flex-wrap items-start gap-tight"
      >
        <div class="table-filter-grid flex-1 basis-3xl">
          <BasicFilterBar :limit="basicFieldLimit" />
          <div v-if="!isNarrow" class="justify-self-start">
            <FilterFieldPicker />
          </div>
        </div>
        <!-- 窄屏把添加条件、展开和搜索重置合成一行，不再各占一行 -->
        <FilterBarActions
          :collapsible="canCollapseFields"
          :expanded="narrowExpanded"
          :hidden-count="hiddenFilledCount"
          :reset-disabled="!canReset"
          @toggle="toggleNarrowExpanded"
          @search="handleBasicSearch"
          @reset="emit('reset')"
        >
          <FilterFieldPicker />
        </FilterBarActions>
        <p role="status" :class="props.ctx.hasUnappliedDraft.value ? 'w-full text-caption-muted' : 'sr-only'">
          {{ props.ctx.hasUnappliedDraft.value ? t('advancedFilter.basicDraftPending') : '' }}
        </p>
      </div>

      <AdvancedFilterPanel v-else :ctx="props.ctx">
        <template #actions>
          <Button
            type="button"
            size="sm"
            :disabled="props.ctx.fields.value.length === 0"
            @click="handleAdvancedApply"
          >
            <ListFilter data-icon="inline-start" aria-hidden="true" />
            {{ t('advancedFilter.applyFilter') }}
          </Button>
          <Button type="button" variant="ghost" size="sm" @click="props.ctx.clearFilter">
            <RotateCcw data-icon="inline-start" aria-hidden="true" />
            {{ t('advancedFilter.clearAll') }}
          </Button>
        </template>
      </AdvancedFilterPanel>

      <div
        v-if="props.ctx.warning.value"
        class="row gap-tight rounded-md border border-warning/40 bg-warning/5 p-tight text-xs text-foreground"
      >
        <CircleExclamationPoint class="size-4 shrink-0 text-warning" aria-hidden="true" />
        {{ props.ctx.warning.value }}
      </div>
    </template>

    <NoticeBar v-else tone="destructive" variant="bordered" size="sm" class="row flex-wrap gap-tight">
      <CircleExclamationPoint class="size-4 shrink-0" aria-hidden="true" />
      {{ t('advancedFilter.metadataLoadFailed') }}
      <Button type="button" variant="ghost" size="sm" class="ml-auto" @click="props.ctx.retryMetadata">
        {{ t('common.retry') }}
      </Button>
    </NoticeBar>

    <FormDialog
      :open="props.ctx.saveOpen.value"
      :title="t('advancedFilter.saveViewTitle')"
      :description="t('advancedFilter.saveViewDescription')"
      width="sm"
      :loading="props.ctx.saving.value"
      :ok-disabled="saveConfirmDisabled"
      @update:open="props.ctx.setSaveOpen"
      @submit="props.ctx.saveAs"
      @cancel="props.ctx.setSaveOpen(false)"
    >
      <FormField :id="`${formId}-advanced-filter-view-name`" v-slot="{ control }" :label="t('advancedFilter.viewName')" required>
        <TextInput
          v-bind="control"
          :model-value="props.ctx.saveName.value"
          maxlength="64"
          :disabled="props.ctx.saving.value"
          autofocus
          :placeholder="t('advancedFilter.viewNamePlaceholder')"
          @update:model-value="value => props.ctx?.setSaveName(String(value))"
        />
      </FormField>
    </FormDialog>
  </div>
</template>

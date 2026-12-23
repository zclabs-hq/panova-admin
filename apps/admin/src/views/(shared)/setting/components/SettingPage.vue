<script setup lang="ts">
import type { SettingDefinitionType } from '@panova/framework/enums'
import type { SettingNavigationCategory, UseSettingCenterReturn } from '../composables/useSettingCenter'
import { Save, Search } from '@lucide/vue'
import { EmptyState, LoadingState } from '@panova/framework/components/feedback'
import { PageMain } from '@panova/framework/components/page'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingGroupNav from './SettingGroupNav.vue'

/** 系统设置页面由入口提供加载、编辑和保存上下文 */
interface Props {
  /** 当前设置层的导航与草稿流程 */
  ctx: UseSettingCenterReturn
  /** 入口提供的只读概览，不参与设置字段保存 */
  overview?: { category: string, label: string, active: boolean }
}

// 平台与租户系统设置共用的页面结构
defineOptions({ name: 'SettingPage' })

const props = defineProps<Props>()

/** 在可编辑设置和只读概览之间切换 */
const emit = defineEmits<{
  /** 选择只读概览 */
  showOverview: []
  /** 选择可编辑设置 */
  showSettings: []
}>()

const { t } = useI18n()

/** 模板使用的系统设置上下文 */
const ctx = props.ctx

/** 本地概览入口不占用后端设置枚举 */
type NavigationKey = SettingDefinitionType | 'overview'

/** 原设置导航与入口提供的只读概览 */
const categories = computed<SettingNavigationCategory<NavigationKey>[]>(() => {
  const overview = props.overview

  const keyword = ctx.keyword.value.trim().toLowerCase()

  const matches = overview && `${overview.category} ${overview.label}`.toLowerCase().includes(keyword)

  const result: SettingNavigationCategory<NavigationKey>[] = [...ctx.navigationCategories.value]

  if (matches) {
    result.unshift({
      category: 'overview',
      label: overview.category,
      items: [
        { key: 'overview', label: overview.label },
      ],
    })
  }
  return result
})

/** 当前导航选中项 */
const active = computed<NavigationKey>(() => props.overview?.active ? 'overview' : ctx.activeSettingKey.value)

/**
 * 选择概览时保留设置草稿，选择设置时使用原保存流程
 * @param key 选中的导航项
 */
function handleSelect(key: NavigationKey) {
  if (key === 'overview') {
    emit('showOverview')
  }
  else {
    ctx.setActiveSetting(key)
    emit('showSettings')
  }
}

watch(categories, (next) => {
  if (next.length === 0)
    return

  const includesOverview = next.some(category => category.items.some(item => item.key === 'overview'))

  if (props.overview?.active && !includesOverview)
    emit('showSettings')
  else if (!props.overview?.active && ctx.navigationCategories.value.length === 0 && includesOverview)
    emit('showOverview')
})
</script>

<template>
  <!-- 系统设置：宽屏左右分栏；窄屏工具栏、导航和内容卡片使用相同间距，内容卡片占满剩余高度并在内部滚动 -->
  <PageMain class="min-h-0">
    <div class="col min-h-0 flex-1 gap-tight">
      <!-- 配置范围按内容占列，搜索紧随其后；宽屏留白放在搜索与操作之间 -->
      <div
        class="grid items-center gap-tight"
        :class="[
          $slots['toolbar-after-search'] && ctx.isTenantContext.value ? 'grid-cols-[auto_repeat(2,minmax(0,1fr))_auto]' : 'grid-cols-[auto_minmax(0,1fr)_auto]',
          $slots['toolbar-before'] ? 'lg:grid-cols-[auto_repeat(11,minmax(0,1fr))]' : 'lg:grid-cols-12',
        ]"
      >
        <div
          v-if="$slots['toolbar-before']"
          class="contents"
        >
          <slot name="toolbar-before" />
        </div>

        <TextInput
          v-model="ctx.keyword.value"
          class="min-w-0 lg:col-span-3"
          :class="!$slots['toolbar-before'] ? 'col-span-2' : 'col-span-1'"
          :placeholder="t('page.system.setting.center.searchPlaceholder')"
        >
          <template #prefix>
            <Search class="size-4" />
          </template>
        </TextInput>

        <slot name="toolbar-after-search" />

        <div
          class="col-span-1 row min-w-0 flex-wrap justify-end gap-tight lg:col-span-4 lg:col-end-13 xl:col-span-5 xl:col-end-13"
          :class="$slots['toolbar-after-search'] && ctx.isTenantContext.value ? 'col-end-5' : 'col-end-4'"
        >
          <slot name="toolbar-actions" />
          <LoadingButton
            v-if="!props.overview?.active"
            size="sm"
            :loading="ctx.saving.value"
            :disabled="!ctx.hasUnsavedChanges.value || ctx.isBusy.value"
            @click="ctx.saveActiveSetting"
          >
            <template #icon>
              <Save />
            </template>
            {{ t('common.save') }}
          </LoadingButton>
        </div>
      </div>

      <slot v-if="ctx.needsContextSelection.value" name="empty-context" />

      <template v-else>
        <LoadingState v-if="ctx.loading.value" kind="form" :rows="6" class="min-h-0 flex-1" />

        <EmptyState
          v-else-if="categories.length === 0"
          :text="ctx.keyword.value.trim().length > 0
            ? t('page.system.setting.center.noMatch')
            : t('page.system.setting.center.empty')"
          class="h-full min-h-0 flex-1"
        />

        <div
          v-else-if="ctx.draft.value || props.overview?.active"
          class="col min-h-0 flex-1 gap-tight lg:grid lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:gap-base"
        >
          <aside class="min-w-0 shrink-0 lg:col-span-3 lg:min-h-0 lg:overflow-y-auto xl:col-span-2">
            <SettingGroupNav
              :categories="categories"
              :active="active"
              @select="handleSelect"
            />
          </aside>
          <div class="scroll-y-fill min-w-0 [scrollbar-gutter:stable] overscroll-contain rounded-lg surface-raised lg:col-span-9 xl:col-span-10">
            <slot v-if="props.overview?.active" name="overview" />
            <component :is="ctx.activePanel.value" v-else :key="ctx.activeSettingKey.value" :ctx="ctx" />
          </div>
        </div>
      </template>
    </div>

    <slot name="overlay" />
  </PageMain>
</template>

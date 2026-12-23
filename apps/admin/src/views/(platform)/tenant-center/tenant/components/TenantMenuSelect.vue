<script setup lang="ts">
import type { TenantMenuSelectState } from '../composables/useTenantMenuSelection'
import type { TenantModuleFilter } from '../shared/tenant-module'
import { ChevronsDownUp, ChevronsUpDown } from '@lucide/vue'
import { DataTableToolbar } from '@panova/framework/components/data-table'
import { EmptyState, LoadingBar, LoadingState } from '@panova/framework/components/feedback'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { ResponsiveTabs } from '@panova/ui/components/ui-ext/responsive-tabs'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TenantModuleTree from './TenantModuleTree.vue'

// 租户与套餐共用菜单选择面板，统一搜索、筛选、展开和树列表
defineOptions({ name: 'TenantMenuSelect' })

const props = withDefaults(defineProps<{
  /** 菜单草稿和浏览状态，由使用方维护 */
  module: TenantMenuSelectState
  /** 只读模式，仅允许搜索、筛选和展开，禁止勾选 */
  readonly?: boolean
}>(), {
  readonly: false,
})

const emit = defineEmits<{
  /** 请求使用方重新读取菜单 */
  refresh: []
}>()

/** 仅业务操作与提示由使用方补充，选择界面保持一致 */
defineSlots<{
  /** 工具栏中的业务操作，如按套餐重置 */
  actions?: () => unknown
  /** 菜单失效等补充提示 */
  hint?: () => unknown
}>()

const { t } = useI18n()

/** 开通状态筛选，桌面与窄屏使用相同选项 */
const FILTER_OPTIONS: readonly { value: TenantModuleFilter, labelKey: string }[] = Object.freeze([
  { value: 'all', labelKey: 'common.all' },
  { value: 'on', labelKey: 'page.system.tenant.moduleFilterOn' },
  { value: 'off', labelKey: 'page.system.tenant.moduleFilterOff' },
])

/** 筛选项随界面语言变化 */
const filterOptions = computed(() => FILTER_OPTIONS.map(option => ({
  value: option.value,
  label: t(option.labelKey),
})))

/** 搜索词与使用方状态同步 */
const keyword = computed({
  get: () => props.module.keyword.value,
  set: (value: string | number) => props.module.setKeyword(String(value)),
})

/** 筛选值与使用方状态同步 */
const filter = computed({
  get: () => props.module.filter.value,
  set: (value: string | number) => props.module.setFilter(FILTER_OPTIONS.find(option => option.value === value)?.value ?? 'all'),
})
</script>

<template>
  <section class="col min-h-0 min-w-0 flex-1 gap-tight">
    <DataTableToolbar
      v-model:search="keyword"
      :search-placeholder="t('page.system.tenant.moduleSearchPlaceholder')"
      :loading="props.module.loading.value"
      @refresh="emit('refresh')"
    >
      <template #actions>
        <slot name="actions" />
        <ResponsiveTabs v-model="filter" :options="filterOptions" :label="t('page.system.tenant.moduleFilterLabel')" dropdown-class="w-28" />
      </template>
      <template #tools>
        <ActionIconButton
          :label="props.module.isAllExpanded.value ? t('common.collapseAll') : t('common.expandAll')"
          variant="outline"
          :tight="false"
          :disabled="props.module.loading.value || props.module.matchedIds.value !== null"
          @click="props.module.toggleExpandAll"
        >
          <component :is="props.module.isAllExpanded.value ? ChevronsDownUp : ChevronsUpDown" />
        </ActionIconButton>
      </template>
    </DataTableToolbar>
    <slot name="hint" />
    <div v-if="props.module.firstLoading.value" class="col min-h-0 flex-1 overflow-auto">
      <LoadingState :rows="8" class="p-base" />
    </div>
    <EmptyState v-else-if="props.module.assignableTree.value.length === 0" class="min-h-0 flex-1" :text="t('page.system.tenant.moduleEmpty')" />
    <EmptyState v-else-if="props.module.matchedIds.value?.size === 0" class="min-h-0 flex-1" :text="t('page.system.tenant.moduleNoMatch')" />
    <div v-else class="relative col min-h-0 flex-1 overflow-hidden rounded-md border">
      <LoadingBar v-if="props.module.loading.value" />
      <TenantModuleTree
        :module="props.module"
        :readonly="props.readonly"
        :inert="props.module.loading.value"
        :class="props.module.loading.value && 'opacity-50'"
      />
    </div>
  </section>
</template>

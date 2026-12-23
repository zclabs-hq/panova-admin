<script setup lang="ts">
import { SlidersHorizontal } from '@lucide/vue'
import { EmptyState } from '@panova/framework/components/feedback'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'
import { SettingPage } from '@/views/(shared)/setting'
import { TenantPicker } from '@/views/(shared)/tenant-center/tenant'
import SettingAccessSheet from './components/SettingAccessSheet.vue'
import SettingScopeBar from './components/SettingScopeBar.vue'
import { useSettingPage } from './composables/useSettingPage'

// 平台设置页组合配置层与字段访问入口
defineOptions({ name: 'PlatformSettingPage' })

const { t } = useI18n()

/** 设置页的层级切换和加载状态 */
const page = useSettingPage()
</script>

<template>
  <SettingPage :ctx="page.center">
    <template #toolbar-before>
      <SettingScopeBar
        class="col-span-1 min-w-0"
        :context-type="page.center.contextType.value"
        :disabled="page.center.isBusy.value"
        @select="page.handleContextTypeSelect"
      />
    </template>

    <template #toolbar-after-search>
      <div
        v-if="page.center.isTenantContext.value"
        class="col-span-1 min-w-0 lg:col-span-3"
        :class="page.center.isBusy.value ? 'pointer-events-none opacity-60' : ''"
      >
        <TenantPicker
          v-model="page.selectedTenant.value"
          :tenants="page.tenantSearch.tenants.value"
          :loading="page.tenantSearch.loading.value"
          :has-more="page.tenantSearch.hasMore.value"
          :page-size="page.tenantSearch.pageSize"
          @search="page.handleTenantSearch"
          @update:model-value="page.handleTenantChange"
        />
      </div>
    </template>

    <template #toolbar-actions>
      <Button
        v-if="!page.center.isTenantContext.value"
        variant="outline"
        size="sm"
        class="gap-tight"
        @click="page.handleOpenAccess"
      >
        <SlidersHorizontal class="size-4" />
        {{ t('page.system.setting.access.trigger') }}
      </Button>
    </template>

    <template #empty-context>
      <EmptyState
        :text="t('page.system.setting.selectTenantFirst')"
        class="h-full min-h-0 flex-1"
      />
    </template>

    <template #overlay>
      <SettingAccessSheet :ctx="page.access" />
    </template>
  </SettingPage>
</template>

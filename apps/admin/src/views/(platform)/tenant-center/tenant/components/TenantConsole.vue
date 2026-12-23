<script setup lang="ts">
import type { TenantAggregateResult, TenantResult } from '@panova/framework/service/api'
import type { UseTenantModuleReturn } from '../composables/useTenantModule'
import type { UseTenantResourcesTabReturn } from '../composables/useTenantResourcesTab'
import type { UseTenantUserTabReturn } from '../composables/useTenantUserTab'
import type { TenantTab } from '../shared'
import { ArrowLeft, ChevronLeft, ChevronRight } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Button } from '@panova/ui/components/ui/button'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { TENANT_TABS } from '../shared'
import TenantImpersonationTab from './tabs/TenantImpersonationTab.vue'
import TenantModuleTab from './tabs/TenantModuleTab.vue'
import TenantOverviewTab from './tabs/TenantOverviewTab.vue'
import TenantResourcesTab from './tabs/TenantResourcesTab.vue'
import TenantUserTab from './tabs/TenantUserTab.vue'
import TenantConsoleHeader from './TenantConsoleHeader.vue'

/** 当前租户在列表本页中的位置和相邻租户 */
interface TenantNeighbors {
  current: number
  total: number
  prev: Nullable<TenantResult>
  next: Nullable<TenantResult>
}

/** 租户详情页签所需的数据和操作权限 */
interface Props {
  /** 当前选中的租户 */
  tenant: Nullable<TenantResult>
  /** 租户聚合详情；首次加载时可为空 */
  aggregate: TenantAggregateResult | undefined
  /** 租户聚合查询是否正在加载 */
  loading: boolean
  /** 本页中的位置与相邻租户，列表中找不到当前租户时为空 */
  neighbors: Nullable<TenantNeighbors>
  /** 租户文件存储名称，为空表示使用平台默认存储 */
  storageName: Nullable<string>
  /** 当前详情页签 */
  activeTab: TenantTab
  /** 模块开通页签的状态和操作 */
  module: UseTenantModuleReturn
  /** 资源分配页签的状态和操作 */
  resources: UseTenantResourcesTabReturn
  /** 成员页签的状态和操作 */
  userTab: UseTenantUserTabReturn
  /** 是否允许编辑租户 */
  canUpdate: boolean
  /** 是否允许切换租户状态 */
  canStatus: boolean
  /** 是否允许删除租户 */
  canDelete: boolean
  /** 是否允许代入租户管理员 */
  canImpersonate: boolean
  /** 是否允许查看模块开通 */
  canViewModule: boolean
  /** 是否允许查看成员列表 */
  canViewUsers: boolean
  /** 是否允许查看代入记录 */
  canViewImpersonation: boolean
}

/** 将详情页操作交给平台租户页面处理 */
interface Emits {
  /** 用户切换租户详情页签 */
  (e: 'update:activeTab', value: TenantTab): void
  /** 请求编辑当前租户 */
  (e: 'edit', value: TenantResult): void
  /** 请求切换租户启停状态 */
  (e: 'toggleStatus', value: TenantResult): void
  /** 请求归档当前租户 */
  (e: 'archive', value: TenantResult): void
  /** 请求删除当前租户 */
  (e: 'delete', value: TenantResult): void
  /** 请求代入当前租户管理员 */
  (e: 'impersonateOwner'): void
  /** 返回租户列表 */
  (e: 'back'): void
  /** 切换到列表中相邻的租户 */
  (e: 'navigate', value: TenantResult): void
}

// 租户详情：租户资料，以及概况、资源、菜单、成员和代入页签
defineOptions({ name: 'TenantConsole' })

const props = defineProps<Props>()

const emit = defineEmits<Emits>()

const { t } = useI18n()

/**
 * 页签上附带的数量；成员数来自聚合详情，代入日志没有总数接口，不显示数量
 * @param tab 详情页签
 */
function tabCount(tab: TenantTab): Nullable<string> {
  if (tab === 'module')
    return `${props.module.activatedAssignableCount.value}/${props.module.assignableCount.value}`

  if (tab === 'user' && props.aggregate)
    return String(props.aggregate.memberCount)

  return null
}

/** 按权限过滤当前身份可见的详情页签 */
const visibleTabs = computed(() => TENANT_TABS.filter((tab) => {
  if (tab === 'module')
    return props.canViewModule

  if (tab === 'user')
    return props.canViewUsers

  if (tab === 'impersonation')
    return props.canViewImpersonation

  return true
}))

// 当前页签无权限时自动回退到概览页签
watch([
  () => props.activeTab,
  visibleTabs,
], ([tab, allowed]) => {
  if (!allowed.includes(tab))
    emit('update:activeTab', TENANT_TABS[0])
}, { immediate: true })

/** 双向同步父页面持有的当前页签 */
const tabModel = computed<TenantTab>({
  get: () => props.activeTab,
  set: value => emit('update:activeTab', value),
})
</script>

<template>
  <!-- 返回栏、租户头、页签与内容同属一个详情，统一用单元内间距，避免上松下紧 -->
  <section class="col min-h-0 min-w-0 flex-1 gap-tight">
    <!-- 返回列表、当前位置，以及在本页租户间切换 -->
    <nav class="row-between shrink-0 gap-base" :aria-label="t('route.tenantCenter.tenant')">
      <div class="row min-w-0 gap-tight">
        <ActionIconButton :label="t('common.backToList')" :tight="false" @click="emit('back')">
          <ArrowLeft />
        </ActionIconButton>
        <Button variant="link" size="sm" class="px-0 font-normal text-muted-foreground" @click="emit('back')">
          {{ t('route.tenantCenter.tenant') }}
        </Button>
        <span class="text-muted-foreground">/</span>
        <span class="truncate font-medium">{{ props.tenant?.name }}</span>
      </div>
      <div v-if="props.neighbors" class="row shrink-0 gap-tight">
        <span class="text-caption-muted">
          {{ t('page.system.tenant.position', { current: props.neighbors.current, total: props.neighbors.total }) }}
        </span>
        <ActionIconButton
          :label="t('page.system.tenant.prevTenant')"
          :tight="false"
          variant="outline"
          :disabled="!props.neighbors.prev"
          @click="props.neighbors.prev && emit('navigate', props.neighbors.prev)"
        >
          <ChevronLeft />
        </ActionIconButton>
        <ActionIconButton
          :label="t('page.system.tenant.nextTenant')"
          :tight="false"
          variant="outline"
          :disabled="!props.neighbors.next"
          @click="props.neighbors.next && emit('navigate', props.neighbors.next)"
        >
          <ChevronRight />
        </ActionIconButton>
      </div>
    </nav>

    <div class="shrink-0 overflow-hidden rounded-md surface-raised">
      <TenantConsoleHeader
        :tenant="props.tenant"
        :admin="props.aggregate?.admin"
        :storage-name="props.storageName"
        :loading="props.loading"
        :can-update="props.canUpdate"
        :can-status="props.canStatus"
        :can-delete="props.canDelete"
        @edit="emit('edit', $event)"
        @toggle-status="emit('toggleStatus', $event)"
        @archive="emit('archive', $event)"
        @delete="emit('delete', $event)"
      />
    </div>

    <!-- 租户数据返回前不挂载标签页，避免成员表使用空租户 ID 查询 -->
    <div v-if="props.loading && !props.tenant" class="col min-h-0 flex-1 gap-tight">
      <Skeleton class="h-control w-64" />
      <Skeleton class="min-h-64 flex-1 rounded-md" />
    </div>

    <div v-else-if="!props.tenant" class="state-fill-muted rounded-md surface-raised">
      {{ t('page.system.tenant.noTenantSelected') }}
    </div>

    <Tabs
      v-else
      v-model="tabModel"
      class="col min-h-0 flex-1 gap-tight"
    >
      <div class="shrink-0 overflow-x-auto">
        <TabsList class="tabs-list-compact">
          <TabsTrigger
            v-for="tab in visibleTabs"
            :key="tab"
            :value="tab"
            class="tabs-trigger-compact"
          >
            {{ t(`page.system.tenant.tabs.${tab}`) }}
            <span v-if="tabCount(tab)" class="text-caption-muted">{{ tabCount(tab) }}</span>
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="overview" class="tabs-content-fill">
        <TenantOverviewTab
          :aggregate="props.aggregate"
          :loading="props.loading"
          :module="props.module"
          :can-impersonate="props.canImpersonate"
          :can-view-module="props.canViewModule"
          :can-view-impersonation="props.canViewImpersonation"
          @view-module="tabModel = 'module'"
          @view-impersonation="tabModel = 'impersonation'"
          @impersonate-owner="emit('impersonateOwner')"
        />
      </TabsContent>
      <TabsContent value="resources" class="tabs-content-fill rounded-md surface-raised p-base">
        <TenantResourcesTab :ctx="props.resources" />
      </TabsContent>
      <TabsContent v-if="props.canViewModule" value="module" class="tabs-content-fill rounded-md surface-raised p-base">
        <TenantModuleTab :tenant="props.tenant" :module="props.module" />
      </TabsContent>
      <TabsContent v-if="props.canViewUsers" value="user" class="tabs-content-fill rounded-md surface-raised p-base">
        <TenantUserTab :ctx="props.userTab" />
      </TabsContent>
      <TabsContent v-if="props.canViewImpersonation" value="impersonation" class="tabs-content-fill rounded-md surface-raised p-base">
        <TenantImpersonationTab v-if="props.tenant" :tenant="props.tenant" />
      </TabsContent>
    </Tabs>
  </section>
</template>

<script setup lang="ts">
import type { TenantResult } from '@panova/framework/service/api'
import { TABLE_KEY } from '@panova/framework/constants'
import { WORKSPACE_TYPE } from '@panova/framework/enums'
import { Tabs, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTenantList } from '@/views/(platform)/tenant-center/tenant'
import { CodeRulePage, useCodeRulePage } from '@/views/(shared)/system/code-rule'
import { TenantPicker } from '@/views/(shared)/tenant-center/tenant'

// 平台编码规则页，默认维护平台规则，可切换到某租户维护其租户规则
defineOptions({ name: 'PlatformSystemCodeRule' })

const { t } = useI18n()

/** 当前维护平台规则还是租户规则，默认平台规则 */
const contextType = ref(WORKSPACE_TYPE.PLATFORM)

/** 租户工作区选中的租户 */
const selectedTenant = ref<Nullable<TenantResult>>(null)

/** 租户选择器的远程搜索 */
const tenantSearch = useTenantList()

/** 共享的列表、编辑和流水值流程 */
const ctx = useCodeRulePage({
  tableKey: TABLE_KEY.PLATFORM_CODE_RULE,
  tenantRule: () => contextType.value === WORKSPACE_TYPE.TENANT,
  tenantId: () => selectedTenant.value?.id,
})

/**
 * 切换平台规则或租户规则，页签回传的非法值忽略
 * @param value 页签回传的值
 */
function handleContextTypeChange(value: string | number) {
  if (value === WORKSPACE_TYPE.PLATFORM || value === WORKSPACE_TYPE.TENANT)
    contextType.value = value
}

/**
 * 搜索租户，空关键词立即重置，避免显示上次结果
 * @param keyword 租户名称或编码关键词
 */
function handleTenantSearch(keyword: string) {
  if (keyword.length === 0) {
    tenantSearch.resetKeyword()
    return
  }
  tenantSearch.updateKeyword(keyword)
}
</script>

<template>
  <CodeRulePage :ctx="ctx">
    <template #toolbar-before>
      <Tabs :model-value="contextType" @update:model-value="handleContextTypeChange">
        <TabsList class="tabs-list-compact" :aria-label="t('page.system.codeRule.workspace.label')">
          <TabsTrigger :value="WORKSPACE_TYPE.PLATFORM" class="tabs-trigger-compact">
            {{ t('page.system.codeRule.workspace.platform') }}
          </TabsTrigger>
          <TabsTrigger :value="WORKSPACE_TYPE.TENANT" class="tabs-trigger-compact">
            {{ t('page.system.codeRule.workspace.tenant') }}
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <div v-if="contextType === WORKSPACE_TYPE.TENANT" class="w-64">
        <TenantPicker
          v-model="selectedTenant"
          :tenants="tenantSearch.tenants.value"
          :loading="tenantSearch.loading.value"
          :has-more="tenantSearch.hasMore.value"
          :page-size="tenantSearch.pageSize"
          @search="handleTenantSearch"
        />
      </div>
    </template>
  </CodeRulePage>
</template>

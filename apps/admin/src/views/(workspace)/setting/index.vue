<script setup lang="ts">
import { TenantQuotaPanel } from '@panova/framework/components/tenant-quota'
import { SettingPage } from '@/views/(shared)/setting'
import { useSettingPage } from './composables/useSettingPage'

// 工作区设置页展示租户级配置
defineOptions({ name: 'WorkspaceSettingPage' })

/** 租户设置页的加载与保存状态 */
const page = useSettingPage()
</script>

<template>
  <SettingPage :ctx="page.center" :overview="page.overview.value" @show-overview="page.showOverview" @show-settings="page.showSettings">
    <template #overview>
      <TenantQuotaPanel />
    </template>
  </SettingPage>
</template>

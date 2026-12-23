<script setup lang="ts">
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { onActivated, onMounted } from 'vue'

// 旧用量地址转入租户系统设置，保留已打开页签和书签的入口
defineOptions({ name: 'WorkspaceTenantUsage' })

const { replaceTo, closeTab } = useNavigation()

/** 配额概览已合并到系统设置 */
async function openSettings() {
  await replaceTo('/workspace/setting')
  await closeTab('/workspace/system/tenant-usage')
}

onMounted(openSettings)
onActivated(openSettings)
</script>

<template>
  <span />
</template>

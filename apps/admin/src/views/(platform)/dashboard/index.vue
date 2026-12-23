<script setup lang="ts">
import { DashboardWorkbench } from '@/views/(shared)/dashboard'

// 平台工作台入口，卡片统一由所属模块经 dashboard:widget 槽位注入
defineOptions({ name: 'PlatformDashboard' })
</script>

<template>
  <DashboardWorkbench workspace="platform" />
</template>

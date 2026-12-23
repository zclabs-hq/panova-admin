<script setup lang="ts">
import { DashboardWorkbench } from '@/views/(shared)/dashboard'

// 租户工作区工作台入口，卡片统一由所属模块经 dashboard:widget 槽位注入
defineOptions({ name: 'Dashboard' })
</script>

<template>
  <DashboardWorkbench workspace="workspace" />
</template>

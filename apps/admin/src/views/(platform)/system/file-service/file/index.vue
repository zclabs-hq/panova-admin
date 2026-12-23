<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { SystemFilePage } from '@/views/(shared)/system/file-service'

// 平台和工作区共用文件页主体，列布局使用平台的表格身份
defineOptions({ name: 'PlatformSystemFile' })
</script>

<template>
  <SystemFilePage :table-key="TABLE_KEY.PLATFORM_FILE" />
</template>

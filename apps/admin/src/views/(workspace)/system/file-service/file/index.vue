<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { SystemFilePage } from '@/views/(shared)/system/file-service'

// 文件管理页
defineOptions({ name: 'SystemFile' })
</script>

<template>
  <SystemFilePage :table-key="TABLE_KEY.WORKSPACE_FILE" />
</template>
